# picgo-plugin-nodeimage

[PicGo](https://github.com/Molunerfinn/PicGo) 插件，支持 [NodeImage](https://nodeimage.com) 图床。

## 特性

- 支持 NodeImage 图床上传
- 解决 PicGo 的 TLS 1.3 兼容性问题（通过系统 curl 实现）
- 跨平台支持（macOS / Linux / Windows）
- GUI 配置界面

## 安装

### GUI 安装

1. 打开 PicGo
2. 进入 **插件设置**
3. 搜索 `nodeimage`
4. 点击安装

### CLI 安装

```bash
picgo install nodeimage
```

## 配置

### GUI 配置

1. 打开 PicGo -> **图床设置**
2. 找到 **NodeImage 图床**
3. 填入 **API Key**
4. 点击「确定」并设为默认图床

### CLI 配置

```bash
picgo set uploader nodeimage
```

或手动编辑 `~/.picgo/config.json`:

```json
{
  "picBed": {
    "uploader": "nodeimage",
    "current": "nodeimage",
    "nodeimage": {
      "apiKey": "your-api-key-here"
    }
  }
}
```

## 获取 API Key

1. 访问 [NodeImage](https://nodeimage.com)
2. 注册并登录账号
3. 在用户设置中获取 API Key

## 系统要求

本插件使用系统 `curl` 命令上传图片以支持 TLS 1.3：

| 平台 | 要求 |
|------|------|
| macOS | 默认支持 |
| Linux | 默认支持 |
| Windows 10/11 | 默认支持 |
| Windows 7/8 | 需手动安装 [curl](https://curl.se/windows/) |

## 技术说明

### 为什么使用 curl？

PicGo 基于 Electron，内置的 Node.js 版本较老，其 HTTP 客户端 (axios) 不支持 TLS 1.3。而 NodeImage 服务器仅支持 TLS 1.3，导致直接请求失败。

本插件通过调用系统 `curl` 命令绕过此限制，因为现代操作系统的 curl 都支持 TLS 1.3。

相关 Issue: [PicGo#1194](https://github.com/Molunerfinn/PicGo/issues/1194)

### API 接口

本插件使用 NodeImage 的上传接口：

- **接口**: `POST https://api.nodeimage.com/api/upload`
- **认证**: `X-API-Key` Header
- **响应格式**:
```json
{
  "success": true,
  "message": "Image uploaded successfully",
  "image_id": "xxx",
  "filename": "xxx.png",
  "links": {
    "direct": "https://cdn.nodeimage.com/i/xxx.png",
    "markdown": "![image](https://cdn.nodeimage.com/i/xxx.png)"
  }
}
```

## 开发

```bash
# 克隆项目
git clone https://github.com/YOUR_USERNAME/picgo-plugin-nodeimage.git
cd picgo-plugin-nodeimage

# 本地安装到 PicGo
cd ~/.picgo
npm install /path/to/picgo-plugin-nodeimage

# 重启 PicGo 测试
```

## License

MIT
