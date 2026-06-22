# 手势粒子小球示例

这是一个纯前端静态页面：

- 点击按钮调用电脑摄像头
- 使用 MediaPipe Hand Landmarker 识别人手
- 让一个粒子效果的小球跟随掌心位置移动
- 小球大小会随手掌大小变化

## 运行方式

直接双击 `index.html` 在部分浏览器里可能拿不到摄像头权限，建议使用本地服务器。

如果你装了 Python，可以在当前目录执行：

```powershell
python -m http.server 8080
```

然后访问：

```text
http://localhost:8080
```

## 让其他电脑访问

如果其他电脑和这台电脑在同一个局域网，可以这样做：

1. 在本机项目目录启动服务：

```powershell
python -m http.server 8080 --bind 0.0.0.0
```

2. 在本机查看局域网 IP：

```powershell
ipconfig
```

找到类似 `192.168.x.x` 的 IPv4 地址。

3. 在其他电脑浏览器打开：

```text
http://你的局域网IP:8080
```

例如：

```text
http://192.168.1.23:8080
```

注意：

- 两台电脑必须在同一网络下
- Windows 防火墙如果拦截了 Python，需要允许该端口访问
- 摄像头权限是“谁打开页面谁授权”，所以别的电脑打开后，会调用它自己的摄像头，不是你这台电脑的摄像头

如果你想让任何网络下的电脑都能访问，可以把这个静态项目部署到 GitHub Pages、Netlify 或 Vercel。

## 文件说明

- `index.html` 页面结构
- `styles.css` 页面样式
- `app.js` 摄像头、手部识别、粒子动画逻辑
