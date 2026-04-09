const express = require('express');
const db = require('../config/db');
const { checkLogin } = require('../middleware/auth');
const router = express.Router();

// 添加收藏
router.post('/', checkLogin, async (req, res) => {
    const { product_id } = req.body;
    const user_id = req.session.user.id;
    try {
        await db.query('INSERT INTO favorites (user_id, product_id) VALUES (?, ?)', [user_id, product_id]);
        res.json({ code: 200, message: '收藏成功' });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            res.json({ code: 400, message: '已经收藏过了' });
        } else {
            res.json({ code: 500, message: '服务器错误' });
        }
    }
});

// 取消收藏
router.delete('/:product_id', checkLogin, async (req, res) => {
    const product_id = req.params.product_id;
    const user_id = req.session.user.id;
    await db.query('DELETE FROM favorites WHERE user_id = ? AND product_id = ?', [user_id, product_id]);
    res.json({ code: 200, message: '取消收藏成功' });
});

// 获取我的收藏列表
router.get('/my', checkLogin, async (req, res) => {
    const user_id = req.session.user.id;
    const [rows] = await db.query(
        `SELECT p.*, f.create_time as fav_time 
         FROM favorites f 
         LEFT JOIN products p ON f.product_id = p.id 
         WHERE f.user_id = ? 
         ORDER BY f.create_time DESC`,
        [user_id]
    );
    res.json({ code: 200, data: rows });
});

// 检查是否已收藏
router.get('/check/:product_id', checkLogin, async (req, res) => {
    const product_id = req.params.product_id;
    const user_id = req.session.user.id;
    const [rows] = await db.query('SELECT id FROM favorites WHERE user_id = ? AND product_id = ?', [user_id, product_id]);
    res.json({ code: 200, isFav: rows.length > 0 });
});

module.exports = router;