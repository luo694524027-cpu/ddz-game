#!/bin/bash

# 趣味斗地主 - 腾讯云服务器部署脚本
# 服务器IP: 49.235.143.175

echo "==================================="
echo "  趣味斗地主 - 服务器部署脚本"
echo "==================================="
echo ""

# 颜色定义
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 服务器配置
SERVER_IP="49.235.143.175"
SERVER_PORT="3000"
H5_PORT="5000"

echo -e "${YELLOW}步骤 1/6: 检查服务器连接...${NC}"
ping -c 1 $SERVER_IP > /dev/null 2>&1
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ 服务器连接正常${NC}"
else
    echo -e "${RED}✗ 无法连接到服务器，请检查网络${NC}"
    exit 1
fi

echo ""
echo -e "${YELLOW}步骤 2/6: 构建项目...${NC}"
pnpm build
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ 项目构建成功${NC}"
else
    echo -e "${RED}✗ 项目构建失败${NC}"
    exit 1
fi

echo ""
echo -e "${YELLOW}步骤 3/6: 准备部署文件...${NC}"
# 创建部署目录
DEPLOY_DIR="./deploy-package"
rm -rf $DEPLOY_DIR
mkdir -p $DEPLOY_DIR

# 复制必要文件
cp -r dist-server $DEPLOY_DIR/
cp -r dist-weapp $DEPLOY_DIR/
cp -r dist-web $DEPLOY_DIR/
cp package.json $DEPLOY_DIR/
cp pnpm-lock.yaml $DEPLOY_DIR/
cp .env.local $DEPLOY_DIR/
cp -r server/.env $DEPLOY_DIR/server.env

echo -e "${GREEN}✓ 部署文件准备完成${NC}"

echo ""
echo -e "${YELLOW}步骤 4/6: 生成部署指南...${NC}"
cat > $DEPLOY_DIR/DEPLOY_GUIDE.md << 'EOF'
# 服务器部署指南

## 服务器信息
- IP地址: 49.235.143.175
- 后端端口: 3000
- 前端端口: 5000

## 一、服务器环境准备

### 1. 安装 Node.js (18+)
```bash
# 使用 nvm 安装
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 18
nvm use 18
```

### 2. 安装 PM2（进程管理）
```bash
npm install -g pm2
```

### 3. 安装 pnpm
```bash
npm install -g pnpm
```

## 二、配置防火墙

### 腾讯云安全组配置
登录腾讯云控制台 → 云服务器 → 安全组 → 添加规则：

| 协议 | 端口 | 来源 | 说明 |
|------|------|------|------|
| TCP | 22 | 0.0.0.0/0 | SSH |
| TCP | 3000 | 0.0.0.0/0 | 后端API |
| TCP | 5000 | 0.0.0.0/0 | 前端H5 |
| TCP | 80 | 0.0.0.0/0 | HTTP |
| TCP | 443 | 0.0.0.0/0 | HTTPS |

### 服务器内部防火墙（如启用）
```bash
# CentOS
sudo firewall-cmd --permanent --add-port=3000/tcp
sudo firewall-cmd --permanent --add-port=5000/tcp
sudo firewall-cmd --reload

# Ubuntu
sudo ufw allow 3000
sudo ufw allow 5000
sudo ufw reload
```

## 三、上传并部署

### 1. 上传文件
```bash
# 在本地执行
scp -r ./deploy-package root@49.235.143.175:/var/www/doudizhu
```

### 2. SSH 连接服务器
```bash
ssh root@49.235.143.175
```

### 3. 安装依赖
```bash
cd /var/www/doudizhu
pnpm install --prod
```

### 4. 启动后端服务
```bash
# 使用 PM2 启动
pm2 start dist-server/main.js --name "doudizhu-api"

# 查看状态
pm2 status

# 查看日志
pm2 logs doudizhu-api
```

### 5. 测试后端
```bash
curl http://localhost:3000/api/hello
```

## 四、配置 Nginx（推荐）

### 1. 安装 Nginx
```bash
# CentOS
sudo yum install nginx

# Ubuntu
sudo apt install nginx
```

### 2. 配置反向代理
```nginx
# /etc/nginx/conf.d/doudizhu.conf
server {
    listen 80;
    server_name 49.235.143.175;  # 或你的域名

    # 后端 API
    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # 前端 H5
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

### 3. 启动 Nginx
```bash
sudo systemctl start nginx
sudo systemctl enable nginx
```

## 五、配置 HTTPS（小程序必需）

### 方案一：使用 Let's Encrypt（免费）
```bash
# 安装 certbot
sudo yum install certbot python3-certbot-nginx  # CentOS
# 或
sudo apt install certbot python3-certbot-nginx  # Ubuntu

# 申请证书（需要域名）
sudo certbot --nginx -d your-domain.com

# 自动续期
sudo crontab -e
# 添加：0 0 1 * * /usr/bin/certbot renew --quiet
```

### 方案二：使用腾讯云 SSL 证书
1. 腾讯云控制台 → SSL证书
2. 申请免费证书
3. 下载 Nginx 格式证书
4. 配置 Nginx

## 六、常用命令

### PM2 相关
```bash
pm2 start app.js          # 启动应用
pm2 stop all              # 停止所有应用
pm2 restart all           # 重启所有应用
pm2 logs                  # 查看日志
pm2 monit                 # 监控
pm2 startup               # 开机自启
pm2 save                  # 保存当前进程列表
```

### Nginx 相关
```bash
sudo nginx -t             # 测试配置
sudo nginx -s reload      # 重载配置
sudo systemctl status nginx  # 查看状态
```

## 七、测试验证

### 1. 测试后端 API
```bash
curl http://49.235.143.175:3000/api/hello
```

### 2. 测试前端访问
浏览器打开: http://49.235.143.175:5000

### 3. 小程序配置
在微信公众平台配置服务器域名：
- request合法域名: https://your-domain.com
EOF

echo -e "${GREEN}✓ 部署指南已生成${NC}"

echo ""
echo -e "${YELLOW}步骤 5/6: 创建快速部署命令...${NC}"
cat > $DEPLOY_DIR/quick-deploy.sh << 'EOF'
#!/bin/bash
# 快速部署脚本 - 在服务器上执行

echo "开始部署趣味斗地主..."

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "请先安装 Node.js"
    exit 1
fi

# 安装依赖
echo "安装依赖..."
pnpm install --prod

# 启动后端
echo "启动后端服务..."
pm2 delete doudizhu-api 2>/dev/null
pm2 start dist-server/main.js --name "doudizhu-api"

echo "部署完成！"
echo "后端地址: http://49.235.143.175:3000"
EOF

chmod +x $DEPLOY_DIR/quick-deploy.sh

echo -e "${GREEN}✓ 快速部署脚本已创建${NC}"

echo ""
echo -e "${YELLOW}步骤 6/6: 打包部署文件...${NC}"
tar -czf doudizhu-deploy.tar.gz -C $DEPLOY_DIR .

echo -e "${GREEN}✓ 部署包已创建: doudizhu-deploy.tar.gz${NC}"

echo ""
echo "==================================="
echo -e "${GREEN}✓ 部署准备完成！${NC}"
echo "==================================="
echo ""
echo "📋 后续步骤："
echo ""
echo "1. 配置腾讯云安全组（开放 3000 和 5000 端口）"
echo "   控制台: https://console.cloud.tencent.com/cvm/instance"
echo ""
echo "2. 上传部署包到服务器："
echo "   scp doudizhu-deploy.tar.gz root@49.235.143.175:/var/www/"
echo ""
echo "3. SSH 连接服务器："
echo "   ssh root@49.235.143.175"
echo ""
echo "4. 解压并部署："
echo "   cd /var/www && tar -xzf doudizhu-deploy.tar.gz"
echo "   ./quick-deploy.sh"
echo ""
echo "5. 测试后端API："
echo "   curl http://49.235.143.175:3000/api/hello"
echo ""
echo "📖 详细部署指南请查看: deploy-package/DEPLOY_GUIDE.md"
echo ""
