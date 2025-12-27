const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const os = require('os')

// 检测 curl 是否可用
function checkCurl() {
  try {
    execSync('curl --version', { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

module.exports = (ctx) => {
  const handle = async (ctx) => {
    const userConfig = ctx.getConfig('picBed.nodeimage')

    if (!userConfig || !userConfig.apiKey) {
      throw new Error('请先在图床设置中配置 NodeImage API Key')
    }

    if (!checkCurl()) {
      throw new Error('系统未安装 curl，请先安装 curl 命令行工具')
    }

    const apiKey = userConfig.apiKey
    const apiUrl = 'https://api.nodeimage.com/api/upload'
    const imgList = ctx.output

    for (let i = 0; i < imgList.length; i++) {
      const img = imgList[i]

      let imageBuffer
      if (img.buffer) {
        imageBuffer = img.buffer
      } else if (img.base64Image) {
        imageBuffer = Buffer.from(img.base64Image, 'base64')
      } else {
        throw new Error('无法读取图片数据')
      }

      const fileName = img.fileName || `image_${Date.now()}.png`

      // 写入临时文件
      const tempDir = os.tmpdir()
      const tempFile = path.join(tempDir, `picgo_nodeimage_${Date.now()}_${fileName}`)

      try {
        fs.writeFileSync(tempFile, imageBuffer)

        // 使用系统 curl 发送请求（支持 TLS 1.3）
        // 跨平台兼容：使用双引号包裹路径
        const curlCmd = `curl -s -X POST "${apiUrl}" -H "X-API-Key: ${apiKey}" -F "image=@${tempFile.replace(/\\/g, '/')}"`

        const result = execSync(curlCmd, {
          encoding: 'utf-8',
          timeout: 120000,  // 2分钟超时，大文件需要更长时间
          windowsHide: true  // Windows 下隐藏命令行窗口
        })

        // 清理临时文件
        fs.unlinkSync(tempFile)

        let body
        try {
          body = JSON.parse(result)
        } catch (e) {
          throw new Error('响应解析失败: ' + result.substring(0, 100))
        }

        if (body.error) {
          throw new Error('NodeImage: ' + body.error)
        }

        // 获取图片 URL
        const imgUrl = (body.links && body.links.direct) || body.url || body.link

        if (!imgUrl) {
          throw new Error('NodeImage 返回中未找到 URL: ' + JSON.stringify(body))
        }

        img.imgUrl = imgUrl
        img.url = imgUrl

      } catch (err) {
        // 确保清理临时文件
        if (fs.existsSync(tempFile)) {
          fs.unlinkSync(tempFile)
        }
        throw err
      }
    }

    return ctx
  }

  const config = (ctx) => {
    const userConfig = ctx.getConfig('picBed.nodeimage') || {}

    return [
      {
        name: 'apiKey',
        type: 'input',
        default: userConfig.apiKey || '',
        required: true,
        message: 'API Key',
        alias: 'NodeImage API Key'
      }
    ]
  }

  const register = () => {
    ctx.helper.uploader.register('nodeimage', {
      handle,
      name: 'NodeImage 图床',
      config
    })
  }

  const guiMenu = (ctx) => {
    return [
      {
        label: '测试 API 连接',
        async handle (ctx, guiApi) {
          const userConfig = ctx.getConfig('picBed.nodeimage')
          if (!userConfig || !userConfig.apiKey) {
            guiApi.showNotification({
              title: 'NodeImage',
              body: '请先配置 API Key'
            })
            return
          }

          if (!checkCurl()) {
            guiApi.showNotification({
              title: 'NodeImage',
              body: '系统未安装 curl'
            })
            return
          }

          try {
            const result = execSync(`curl -s "https://api.nodeimage.com/api/images" -H "X-API-Key: ${userConfig.apiKey}"`, {
              encoding: 'utf-8',
              timeout: 10000,
              windowsHide: true
            })
            const body = JSON.parse(result)
            if (body.error) {
              guiApi.showNotification({
                title: 'NodeImage 连接失败',
                body: body.error
              })
            } else {
              guiApi.showNotification({
                title: 'NodeImage 连接成功',
                body: 'API Key 有效'
              })
            }
          } catch (e) {
            guiApi.showNotification({
              title: 'NodeImage 连接失败',
              body: e.message
            })
          }
        }
      }
    ]
  }

  return {
    uploader: 'nodeimage',
    register,
    guiMenu
  }
}
