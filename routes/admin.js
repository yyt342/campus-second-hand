const express = require('express');
const db = require('../config/db');
const { checkAdmin } = require('../middleware/auth');
const router = express.Router();

// 所有管理员路由都需要 checkAdmin 中间件
router.use(checkAdmin);

// ========== 数据统计 ==========
router.get('/stats', async (req, res) => {
    try {
        // 总订单数
        const [totalOrders] = await db.query('SELECT COUNT(*) as count FROM orders');
        // 总交易金额（已支付）
        const [totalAmount] = await db.query('SELECT SUM(amount) as total FROM orders WHERE pay_status = 1');
        // 当月订单数
        const [monthOrders] = await db.query(
            'SELECT COUNT(*) as count FROM orders WHERE MONTH(create_time) = MONTH(NOW()) AND YEAR(create_time) = YEAR(NOW())'
        );
        // 当月交易金额
        const [monthAmount] = await db.query(
            'SELECT SUM(amount) as total FROM orders WHERE pay_status = 1 AND MONTH(pay_time) = MONTH(NOW()) AND YEAR(pay_time) = YEAR(NOW())'
        );
        // 月度统计（最近6个月）
        const [monthly] = await db.query(
            `SELECT DATE_FORMAT(create_time, '%Y-%m') as month, COUNT(*) as count, SUM(amount) as amount 
             FROM orders 
             WHERE create_time > DATE_SUB(NOW(), INTERVAL 6 MONTH) 
             GROUP BY month 
             ORDER BY month`
        );
        // 分类统计
        const [categoryStats] = await db.query(
            `SELECT c.name, COUNT(p.id) as count 
             FROM categories c 
             LEFT JOIN products p ON c.id = p.category_id 
             GROUP BY c.id`
        );
        
        res.json({
            code: 200,
            data: {
                totalOrders: totalOrders[0].count || 0,
                totalAmount: totalAmount[0].total || 0,
                monthOrders: monthOrders[0].count || 0,
                monthAmount: monthAmount[0].total || 0,
                monthly: monthly,
                categoryStats: categoryStats
            }
        });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// ========== 用户管理 ==========
// 获取所有用户（按 ID 正序排列）
router.get('/users', async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT id, username, nickname, email, phone, role, status, create_time FROM users ORDER BY id ASC'
        );
        res.json({ code: 200, data: rows });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// 更新用户状态（启用/禁用）
router.put('/users/:id/status', async (req, res) => {
    const { status } = req.body;
    const id = req.params.id;
    try {
        await db.query('UPDATE users SET status = ? WHERE id = ?', [status, id]);
        res.json({ code: 200, message: '更新成功' });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// ========== 商品管理 ==========
// 获取所有商品
router.get('/products', async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT p.*, u.nickname as seller FROM products p LEFT JOIN users u ON p.user_id = u.id ORDER BY p.create_time DESC'
        );
        res.json({ code: 200, data: rows });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// 删除商品
router.delete('/products/:id', async (req, res) => {
    const id = req.params.id;
    try {
        await db.query('DELETE FROM favorites WHERE product_id = ?', [id]);
        await db.query('DELETE FROM messages WHERE product_id = ?', [id]);
        await db.query('DELETE FROM orders WHERE product_id = ?', [id]);
        const [result] = await db.query('DELETE FROM products WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.json({ code: 404, message: '商品不存在' });
        }
        res.json({ code: 200, message: '删除成功' });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// ========== 订单管理 ==========
router.get('/orders', async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT o.*, p.title as product_name, 
             buyer.username as buyer_name, seller.username as seller_name 
             FROM orders o 
             LEFT JOIN products p ON o.product_id = p.id 
             LEFT JOIN users buyer ON o.buyer_id = buyer.id 
             LEFT JOIN users seller ON o.seller_id = seller.id 
             ORDER BY o.create_time DESC`
        );
        res.json({ code: 200, data: rows });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// ========== 分类管理 ==========
// 获取所有分类
router.get('/categories', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM categories ORDER BY sort_order, id');
        res.json({ code: 200, data: rows });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// 新增分类
router.post('/categories', async (req, res) => {
    const { name, sort_order } = req.body;
    if (!name) {
        return res.json({ code: 400, message: '分类名称不能为空' });
    }
    try {
        const [result] = await db.query(
            'INSERT INTO categories (name, sort_order) VALUES (?, ?)',
            [name, sort_order || 0]
        );
        res.json({ code: 200, message: '添加成功', data: { id: result.insertId } });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// 更新分类
router.put('/categories/:id', async (req, res) => {
    const id = req.params.id;
    const { name, sort_order } = req.body;
    try {
        await db.query('UPDATE categories SET name = ?, sort_order = ? WHERE id = ?', [name, sort_order, id]);
        res.json({ code: 200, message: '更新成功' });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// 删除分类
router.delete('/categories/:id', async (req, res) => {
    const id = req.params.id;
    try {
        // 先检查该分类下是否有商品
        const [products] = await db.query('SELECT id FROM products WHERE category_id = ? LIMIT 1', [id]);
        if (products.length > 0) {
            return res.json({ code: 400, message: '该分类下还有商品，无法删除' });
        }
        await db.query('DELETE FROM categories WHERE id = ?', [id]);
        res.json({ code: 200, message: '删除成功' });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

const multer = require('multer');
const path = require('path');
const fs = require('fs');

// 配置轮播图图片存储
const carouselStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = path.join(__dirname, '../public/uploads/carousels');
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'carousel-' + unique + path.extname(file.originalname));
    }
});
const uploadCarousel = multer({ 
    storage: carouselStorage, 
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif|webp/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('只支持图片文件'));
        }
    }
});

// ========== 轮播图管理 ==========
// 获取所有轮播图
router.get('/carousels', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM carousels ORDER BY sort_order, id');
        res.json({ code: 200, data: rows });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// 新增轮播图（支持图片上传）
router.post('/carousels', uploadCarousel.single('image'), async (req, res) => {
    if (!req.file) {
        return res.json({ code: 400, message: '请选择图片' });
    }
    const image_url = '/uploads/carousels/' + req.file.filename;
    const sort_order = req.body.sort_order || 0;
    try {
        const [result] = await db.query(
            'INSERT INTO carousels (image_url, sort_order) VALUES (?, ?)',
            [image_url, sort_order]
        );
        res.json({ code: 200, message: '添加成功', data: { id: result.insertId } });
    } catch (err) {
        console.error(err);
        // 如果数据库出错，删除已上传的文件
        const filePath = path.join(__dirname, '../public/uploads/carousels', req.file.filename);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// 更新轮播图（只更新排序）
router.put('/carousels/:id', async (req, res) => {
    const id = req.params.id;
    const { sort_order } = req.body;
    try {
        await db.query('UPDATE carousels SET sort_order = ? WHERE id = ?', [sort_order, id]);
        res.json({ code: 200, message: '更新成功' });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// 删除轮播图
router.delete('/carousels/:id', async (req, res) => {
    const id = req.params.id;
    try {
        // 获取图片路径
        const [rows] = await db.query('SELECT image_url FROM carousels WHERE id = ?', [id]);
        if (rows.length > 0 && rows[0].image_url) {
            const filePath = path.join(__dirname, '..', rows[0].image_url);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }
        await db.query('DELETE FROM carousels WHERE id = ?', [id]);
        res.json({ code: 200, message: '删除成功' });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

module.exports = router;