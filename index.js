const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const os = require('os')

// Check if curl is available on the system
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
      throw new Error('Please configure NodeImage API Key in PicBed settings')
    }

    if (!checkCurl()) {
      throw new Error('curl is not installed. Please install curl first')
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
        throw new Error('Unable to read image data')
      }

      const fileName = img.fileName || `image_${Date.now()}.png`

      // Write to temp file
      const tempDir = os.tmpdir()
      const tempFile = path.join(tempDir, `picgo_nodeimage_${Date.now()}_${fileName}`)

      try {
        fs.writeFileSync(tempFile, imageBuffer)

        // Use system curl for TLS 1.3 support
        // Cross-platform: use forward slashes for path
        const curlCmd = `curl -s -X POST "${apiUrl}" -H "X-API-Key: ${apiKey}" -F "image=@${tempFile.replace(/\\/g, '/')}"`

        const result = execSync(curlCmd, {
          encoding: 'utf-8',
          timeout: 120000,  // 2 min timeout for large files
          windowsHide: true  // Hide console window on Windows
        })

        // Clean up temp file
        fs.unlinkSync(tempFile)

        let body
        try {
          body = JSON.parse(result)
        } catch (e) {
          throw new Error('Failed to parse response: ' + result.substring(0, 100))
        }

        if (body.error) {
          throw new Error('NodeImage: ' + body.error)
        }

        // Get image URL
        const imgUrl = (body.links && body.links.direct) || body.url || body.link

        if (!imgUrl) {
          throw new Error('URL not found in response: ' + JSON.stringify(body))
        }

        img.imgUrl = imgUrl
        img.url = imgUrl

      } catch (err) {
        // Ensure temp file cleanup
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
      name: 'NodeImage',
      config
    })
  }

  const guiMenu = (ctx) => {
    return [
      {
        label: 'Test API Connection',
        async handle (ctx, guiApi) {
          const userConfig = ctx.getConfig('picBed.nodeimage')
          if (!userConfig || !userConfig.apiKey) {
            guiApi.showNotification({
              title: 'NodeImage',
              body: 'Please configure API Key first'
            })
            return
          }

          if (!checkCurl()) {
            guiApi.showNotification({
              title: 'NodeImage',
              body: 'curl is not installed'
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
                title: 'NodeImage Connection Failed',
                body: body.error
              })
            } else {
              guiApi.showNotification({
                title: 'NodeImage Connection Success',
                body: 'API Key is valid'
              })
            }
          } catch (e) {
            guiApi.showNotification({
              title: 'NodeImage Connection Failed',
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
