# 趣味斗地主 - 服务器部署指南

## 📋 服务器信息
- **IP地址**: 49.235.143.175
- **后端端口**: 3000
- **前端端口**: 5000 (可选，用于H5预览)

---

## 🚀 快速部署（推荐）

### 方法一：一键部署脚本

```bash
# 1. 上传部署包到服务器
scp deploy-package.tar.gz root@49.235.143.175:/var/www/

# 2. SSH连接服务器
ssh root@49.235.143.175

# 3. 解压并部署
cd /var/www
tar -xzf deploy-package.tar.gz
cd deploy-package
chmod +x quick-deploy.sh
./quick-deploy.sh
```

### 方法二：手动部署

```bash
# 1. SSH连接服务器
ssh root@49.235.143.175

# 2. 安装Node.js (如未安装)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 18
nvm use 18

# 3. 安装pnpm和PM2
npm install -g pnpm pm2

# 4. 创建项目目录
mkdir -p /var/www/doudizhu
cd /var/www/doudizhu

# 5. 上传文件后安装依赖
pnpm install --prod

# 6. 配置环境变量
mkdir -p server
mv server.env server/.env

# 7. 启动服务
pm2 start dist-server/main.js --name "doudizhu-api"
pm2 save
pm2 startup
```

---

## ✅ 验证部署

```bash
# 测试后端API
curl http://localhost:3000/api/hello

# 预期返回
{"message":"Hello World!"}

# 查看服务状态
pm2 status

# 查看日志
pm2 logs doudizhu-api
```

---

## 📱 小程序配置

部署完成后，需要在**微信公众平台**配置服务器域名：

1. 登录 [微信公众平台](https://mp.weixin.qq.com/)
2. 进入「开发」→「开发管理」→「开发设置」
3. 配置 **request合法域名**：
   - 开发环境: `http://49.235.143.175:3000`
   - 生产环境: `https://your-domain.com` (需HTTPS)

---

## 🔒 HTTPS配置（生产必需）

小程序正式环境必须使用HTTPS，推荐方案：

### 方案一：Let's Encrypt（免费）

```bash
# 1. 安装certbot
sudo yum install certbot python3-certbot-nginx  # CentOS
# 或
sudo apt install certbot python3-certbot-nginx  # Ubuntu

# 2. 申请证书（需要域名）
sudo certbot --nginx -d your-domain.com

# 3. 自动续期
sudo crontab -e
# 添加: 0 0 1 * * /usr/bin/certbot renew --quiet
```

### 方案二：腾讯云SSL证书

1. 登录 [腾讯云SSL证书控制台](https://console.cloud.tencent.com/ssl)
2. 申请免费证书
3. 下载Nginx格式证书
4. 配置Nginx

---

## 🛠️ 常用命令

### PM2 进程管理

```bash
pm2 start dist-server/main.js --name "doudizhu-api"  # 启动
pm2 stop doudizhu-api                               # 停止
pm2 restart doudizhu-api                            # 重启
pm2 logs doudizhu-api                               # 查看日志
pm2 monit                                           # 监控面板
pm2 delete doudizhu-api                             # 删除进程
pm2 save                                            # 保存进程列表
pm2 startup                                         # 设置开机自启
```

### Nginx 配置（可选）

```nginx
# /etc/nginx/conf.d/doudizhu.conf
server {
    listen 80;
    server_name 49.235.143.175;  # 或你的域名

    # 后端API
    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # 前端H5
    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## ❓ 常见问题

### 1. 端口被占用

```bash
# 查看端口占用
lsof -i:3000

# 杀掉进程
kill -9 <PID>
```

### 2. 服务无法访问

```bash
# 检查防火墙
sudo firewall-cmd --list-ports     # CentOS
sudo ufw status                    # Ubuntu

# 检查服务状态
pm2 status
pm2 logs
```

### 3. 数据库连接失败

确认 `.env` 文件中的 Supabase 配置正确：
```
COZE_SUPABASE_URL=your-supabase-url
COZE_SUPABASE_ANON_KEY=your-supabase-key
```

---

## 📞 技术支持

如遇问题，请提供以下信息：
1. `pm2 logs doudizhu-api --lines 50` 的输出
2. `curl http://localhost:3000/api/hello` 的返回
3. 服务器的系统版本: `cat /etc/os-release`
