const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cloudinary = require('cloudinary').v2;

let cloudinaryConfigured = false;

const isCloudinaryEnabled = () => {
  const hasExplicit = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
  const enabled = Boolean(process.env.CLOUDINARY_URL || hasExplicit);

  if (enabled && hasExplicit && !cloudinaryConfigured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    cloudinaryConfigured = true;
  }

  return enabled;
};

const uploadDir = path.join(__dirname, '../../uploads');

const diskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `appliance-${uniqueSuffix}${ext}`);
  },
});

const cloudinaryStorage = {
  _handleFile(req, file, cb) {
    let settled = false;
    const done = (err, info) => {
      if (settled) return;
      settled = true;
      cb(err, info);
    };

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: process.env.CLOUDINARY_FOLDER || 'ause-uploads',
        resource_type: 'image',
        transformation: [{ width: 1400, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
      },
      (err, result) => {
        if (err) return done(err);
        done(null, {
          path: result.secure_url,
          secure_url: result.secure_url,
          public_id: result.public_id,
          filename: result.public_id,
          size: result.bytes,
        });
      }
    );

    file.stream.on('error', done);
    uploadStream.on('error', done);
    file.stream.pipe(uploadStream);
  },

  _removeFile(req, file, cb) {
    if (file?.public_id) {
      cloudinary.uploader.destroy(file.public_id, { resource_type: 'image' }, () => cb(null));
    } else {
      cb(null);
    }
  },
};

// Dynamic storage wrapper: checks env at request time so dotenv load order never breaks Cloudinary
const dynamicStorage = {
  _handleFile(req, file, cb) {
    const activeStorage = isCloudinaryEnabled() ? cloudinaryStorage : diskStorage;
    activeStorage._handleFile(req, file, cb);
  },
  _removeFile(req, file, cb) {
    const activeStorage = isCloudinaryEnabled() ? cloudinaryStorage : diskStorage;
    activeStorage._removeFile(req, file, cb);
  },
};

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|webp/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);

  if (extname && mimetype) {
    cb(null, true);
  } else {
    cb(new Error('Only image files (JPG, JPEG, PNG, WEBP) are allowed.'), false);
  }
};

const upload = multer({
  storage: dynamicStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
});

const getUploadedImageUrl = (file) => {
  if (!file) return null;
  if (file.secure_url) return file.secure_url;
  if (typeof file.path === 'string' && /^https?:\/\//i.test(file.path)) {
    return file.path;
  }
  return file.filename ? `/uploads/${file.filename}` : null;
};

upload.getUploadedImageUrl = getUploadedImageUrl;
upload.isCloudinaryConfigured = isCloudinaryEnabled;

module.exports = upload;