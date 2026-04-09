const express = require('express');
const db = require('../config/db');
const { checkLogin } = require('../middleware/auth');
const router = express.Router();

// 获取我的地址列表
router.get('/', checkLogin, async (req, res) => {
    const user_id = req.session.user.id;
    const [rows] = await db.query('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC', [user_id]);
    res.json({ code: 200, data: rows });
});

// 添加地址
router.post('/', checkLogin, async (req, res) => {
    const { receiver_name, phone, province, city, district, detail, is_default } = req.body;
    const user_id = req.session.user.id;
    if (is_default) {
        await db.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [user_id]);
    }
    const [result] = await db.query(
        'INSERT INTO addresses (user_id, receiver_name, phone, province, city, district, detail, is_default) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [user_id, receiver_name, phone, province, city, district, detail, is_default || 0]
    );
    res.json({ code: 200, message: '添加成功', data: { id: result.insertId } });
});

// 更新地址
router.put('/:id', checkLogin, async (req, res) => {
    const id = req.params.id;
    const { receiver_name, phone, province, city, district, detail, is_default } = req.body;
    const user_id = req.session.user.id;
    if (is_default) {
        await db.query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [user_id]);
    }
    await db.query(
        'UPDATE addresses SET receiver_name=?, phone=?, province=?, city=?, district=?, detail=?, is_default=? WHERE id=? AND user_id=?',
        [receiver_name, phone, province, city, district, detail, is_default || 0, id, user_id]
    );
    res.json({ code: 200, message: '更新成功' });
});

// 删除地址
router.delete('/:id', checkLogin, async (req, res) => {
    const id = req.params.id;
    const user_id = req.session.user.id;
    await db.query('DELETE FROM addresses WHERE id=? AND user_id=?', [id, user_id]);
    res.json({ code: 200, message: '删除成功' });
});

module.exports = router;