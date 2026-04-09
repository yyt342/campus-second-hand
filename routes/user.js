const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../config/db');
const { checkLogin } = require('../middleware/auth');
const router = express.Router();

// 头像存储配置
const avatarStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = path.join(__dirname, '../public/uploads/avatars');
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'avatar-' + unique + path.extname(file.originalname));
    }
});
const uploadAvatar = multer({ storage: avatarStorage, limits: { fileSize: 2 * 1024 * 1024 } });

// 获取个人信息
router.get('/profile', checkLogin, async (req, res) => {
    const user_id = req.session.user.id;
    const [rows] = await db.query('SELECT id, username, nickname, email, phone, avatar, create_time FROM users WHERE id = ?', [user_id]);
    res.json({ code: 200, data: rows[0] });
});

// 更新个人信息
router.put('/profile', checkLogin, async (req, res) => {
    const { nickname, email, phone } = req.body;
    const user_id = req.session.user.id;
    await db.query('UPDATE users SET nickname=?, email=?, phone=? WHERE id=?', [nickname, email, phone, user_id]);
    if (nickname) req.session.user.nickname = nickname;
    res.json({ code: 200, message: '更新成功' });
});

// 上传头像
router.post('/avatar', checkLogin, uploadAvatar.single('avatar'), async (req, res) => {
    if (!req.file) {
        return res.json({ code: 400, message: '请选择图片' });
    }
    const avatarUrl = '/uploads/avatars/' + req.file.filename;
    const userId = req.session.user.id;
    await db.query('UPDATE users SET avatar = ? WHERE id = ?', [avatarUrl, userId]);
    req.session.user.avatar = avatarUrl;
    res.json({ code: 200, message: '头像更新成功', data: { avatar: avatarUrl } });
});

module.exports = router;