const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../config/db');
const { checkLogin } = require('../middleware/auth');
const router = express.Router();

// 图片上传配置
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = path.join(__dirname, '../public/uploads/products');
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'prod-' + unique + path.extname(file.originalname));
    }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// 获取商品列表
router.get('/', async (req, res) => {
    const { category_id, keyword, page = 1, pageSize = 10 } = req.query;
    const offset = (page - 1) * pageSize;
    let sql = `SELECT p.*, u.nickname as seller_name, u.avatar as seller_avatar, c.name as category_name 
               FROM products p 
               LEFT JOIN users u ON p.user_id = u.id 
               LEFT JOIN categories c ON p.category_id = c.id 
               WHERE p.status = 1`;
    const params = [];
    if (category_id) {
        sql += ' AND p.category_id = ?';
        params.push(category_id);
    }
    if (keyword) {
        sql += ' AND (p.title LIKE ? OR p.description LIKE ?)';
        params.push(`%${keyword}%`, `%${keyword}%`);
    }
    sql += ' ORDER BY p.create_time DESC LIMIT ? OFFSET ?';
    params.push(parseInt(pageSize), offset);
    
    const [rows] = await db.query(sql, params);
    const [countResult] = await db.query('SELECT COUNT(*) as total FROM products p WHERE p.status = 1');
    res.json({
        code: 200,
        data: rows,
        total: countResult[0].total,
        page: parseInt(page),
        pageSize: parseInt(pageSize)
    });
});

// 获取商品详情
router.get('/:id', async (req, res) => {
    const id = req.params.id;
    const [rows] = await db.query(
        `SELECT p.*, u.nickname, u.avatar as seller_avatar 
         FROM products p 
         LEFT JOIN users u ON p.user_id = u.id 
         WHERE p.id = ?`,
        [id]
    );
    if (rows.length === 0) {
        return res.json({ code: 404, message: '商品不存在' });
    }
    await db.query('UPDATE products SET view_count = view_count + 1 WHERE id = ?', [id]);
    res.json({ code: 200, data: rows[0] });
});

// 发布商品（必须上传图片）
router.post('/', checkLogin, upload.array('images', 5), async (req, res) => {
    const { title, description, price, category_id } = req.body;
    const user_id = req.session.user.id;
    if (!title || !price) {
        return res.json({ code: 400, message: '标题和价格不能为空' });
    }
    if (!req.files || req.files.length === 0) {
        return res.json({ code: 400, message: '请至少上传一张商品图片' });
    }
    const imageUrls = req.files.map(file => '/uploads/products/' + file.filename);
    const imagesJson = JSON.stringify(imageUrls);
    const [result] = await db.query(
        'INSERT INTO products (user_id, category_id, title, description, price, images) VALUES (?, ?, ?, ?, ?, ?)',
        [user_id, category_id || null, title, description || '', price, imagesJson]
    );
    res.json({ code: 200, message: '发布成功', data: { id: result.insertId, images: imageUrls } });
});

// 我的闲置
router.get('/my/list', checkLogin, async (req, res) => {
    const user_id = req.session.user.id;
    const [rows] = await db.query('SELECT * FROM products WHERE user_id = ? ORDER BY create_time DESC', [user_id]);
    res.json({ code: 200, data: rows });
});

// 下架/上架
router.put('/:id/status', checkLogin, async (req, res) => {
    const id = req.params.id;
    const { status } = req.body;
    const user_id = req.session.user.id;
    await db.query('UPDATE products SET status = ? WHERE id = ? AND user_id = ?', [status, id, user_id]);
    res.json({ code: 200, message: '更新成功' });
});

// 删除商品（同时清理关联数据）
router.delete('/:id', checkLogin, async (req, res) => {
    const id = req.params.id;
    const user_id = req.session.user.id;
    await db.query('DELETE FROM favorites WHERE product_id = ?', [id]);
    await db.query('DELETE FROM messages WHERE product_id = ?', [id]);
    const [result] = await db.query('DELETE FROM products WHERE id = ? AND user_id = ?', [id, user_id]);
    if (result.affectedRows === 0) {
        return res.json({ code: 404, message: '商品不存在或无权限' });
    }
    res.json({ code: 200, message: '删除成功' });
});

module.exports = router;