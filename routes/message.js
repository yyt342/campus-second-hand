const express = require('express');
const db = require('../config/db');
const { checkLogin } = require('../middleware/auth');
const router = express.Router();

// 获取商品留言（含用户头像和昵称）
router.get('/product/:product_id', async (req, res) => {
    const product_id = req.params.product_id;
    const [rows] = await db.query(
        `SELECT m.*, u.nickname, u.avatar 
         FROM messages m 
         LEFT JOIN users u ON m.user_id = u.id 
         WHERE m.product_id = ? 
         ORDER BY m.create_time ASC`,
        [product_id]
    );
    res.json({ code: 200, data: rows });
});

// 发表留言
router.post('/', checkLogin, async (req, res) => {
    const { product_id, content } = req.body;
    const user_id = req.session.user.id;
    if (!content || !content.trim()) {
        return res.json({ code: 400, message: '内容不能为空' });
    }
    const [result] = await db.query(
        'INSERT INTO messages (product_id, user_id, content) VALUES (?, ?, ?)',
        [product_id, user_id, content]
    );
    res.json({ code: 200, message: '留言成功', data: { id: result.insertId } });
});

module.exports = router;