import multer from 'multer'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
})

export function receivePackageJson(req, res, next) {
  upload.single('file')(req, res, (error) => {
    if (!error) return next()
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ success: false, message: 'Uploaded manifest must be 5 MB or smaller.' })
    }
    return res.status(400).json({ success: false, message: 'Upload one package.json file using the file field.' })
  })
}
