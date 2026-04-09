const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');

const app = express();

// ========== 中间件 ==========
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静态文件目录
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(path.join(__dirname, 'views')));

// Session 配置
app.use(session({
    secret: 'campus_trading_secret_key_2024',
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: 1000 * 60 * 60 * 24 }
}));

// ========== API 路由 ==========
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');
const productRoutes = require('./routes/product');
const orderRoutes = require('./routes/order');
const favoriteRoutes = require('./routes/favorite');
const messageRoutes = require('./routes/message');
const addressRoutes = require('./routes/address');
const adminRoutes = require('./routes/admin');

app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/address', addressRoutes);
app.use('/api/admin', adminRoutes);

// ========== 页面路由 ==========

// 首页 & 登录注册
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'login.html'));
});
app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'login.html'));
});
app.get('/register', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'register.html'));
});

// 管理员独立入口
app.get('/admin_login', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'admin_login.html'));
});
app.get('/admin_register', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'admin_register.html'));
});

// 用户端页面（支持 /user 和 /user/xxx.html 和 /user/xxx）
app.get('/user', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'user', 'index.html'));
});
app.get('/user/:page', (req, res) => {
    let page = req.params.page;
    // 如果请求的是 /user/xxx?id=1 这种，page 会是 'product-detail.html?id=1'，需要截取
    if (page.includes('?')) {
        page = page.split('?')[0];
    }
    if (!page.endsWith('.html')) {
        page = page + '.html';
    }
    const filePath = path.join(__dirname, 'views', 'user', page);
    res.sendFile(filePath);
});

// 管理员后台页面（/admin 和 /admin/xxx）
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'admin', 'index.html'));
});
app.get('/admin/:page', (req, res) => {
    let page = req.params.page;
    if (page.includes('?')) {
        page = page.split('?')[0];
    }
    if (!page.endsWith('.html')) {
        page = page + '.html';
    }
    const filePath = path.join(__dirname, 'views', 'admin', page);
    res.sendFile(filePath);
});

// 404 处理（可选）
app.use((req, res) => {
    res.status(404).send('页面不存在，请检查网址');
});

// ========== 启动服务器 ==========
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`✅ 服务器已启动: http://localhost:${PORT}`);
    console.log(`📱 用户登录: http://localhost:${PORT}/login`);
    console.log(`👑 管理员登录: http://localhost:${PORT}/admin_login`);
    console.log(`🔐 管理员账号: admin / admin123`);
});