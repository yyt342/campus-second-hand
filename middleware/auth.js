const checkLogin = (req, res, next) => {
    if (!req.session.user) {
        return res.status(401).json({ code: 401, message: '请先登录' });
    }
    next();
};

const checkAdmin = (req, res, next) => {
    if (!req.session.user || req.session.user.role !== 'admin') {
        return res.status(403).json({ code: 403, message: '无权限访问' });
    }
    next();
};

module.exports = { checkLogin, checkAdmin };