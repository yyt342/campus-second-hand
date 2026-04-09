const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const router = express.Router();

// 注册
router.post('/register', async (req, res) => {
    const { username, password, nickname, email, phone, role, adminCode } = req.body;
    if (!username || !password) {
        return res.json({ code: 400, message: '用户名和密码不能为空' });
    }
    try {
        const [existing] = await db.query('SELECT id FROM users WHERE username = ?', [username]);
        if (existing.length > 0) {
            return res.json({ code: 400, message: '用户名已存在' });
        }
        // 如果请求注册为管理员，必须验证注册码
        let finalRole = 'user';
        if (role === 'admin') {
            if (adminCode !== 'admin2024') {
                return res.json({ code: 403, message: '管理员注册码错误' });
            }
            finalRole = 'admin';
        }
        const hashedPassword = await bcrypt.hash(password, 10);
        const [result] = await db.query(
            'INSERT INTO users (username, password, nickname, email, phone, role) VALUES (?, ?, ?, ?, ?, ?)',
            [username, hashedPassword, nickname || username, email || '', phone || '', finalRole]
        );
        res.json({ code: 200, message: '注册成功', data: { id: result.insertId } });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// 登录
router.post('/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const [users] = await db.query('SELECT * FROM users WHERE username = ?', [username]);
        if (users.length === 0) {
            return res.json({ code: 401, message: '用户名或密码错误' });
        }
        const user = users[0];
        const valid = await bcrypt.compare(password, user.password);
        if (!valid) {
            return res.json({ code: 401, message: '用户名或密码错误' });
        }
        // 保存session
        req.session.user = {
            id: user.id,
            username: user.username,
            nickname: user.nickname,
            role: user.role,
            avatar: user.avatar
        };
        res.json({ code: 200, message: '登录成功', data: req.session.user });
    } catch (err) {
        console.error(err);
        res.json({ code: 500, message: '服务器错误' });
    }
});

// 退出登录
router.post('/logout', (req, res) => {
    req.session.destroy();
    res.json({ code: 200, message: '已退出' });
});

// 获取当前登录用户信息
router.get('/me', (req, res) => {
    if (req.session.user) {
        res.json({ code: 200, data: req.session.user });
    } else {
        res.json({ code: 401, message: '未登录' });
    }
});

module.exports = router;