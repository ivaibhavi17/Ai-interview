const fs = require('fs');
const https = require('https');
const path = require('path');

const baseUrl = 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/';
const files = [
  'tiny_face_detector_model-weights_manifest.json',
  'tiny_face_detector_model-shard1',
  'face_expression_model-weights_manifest.json',
  'face_expression_model-shard1'
];

const targetDir = path.join(__dirname, 'public', 'models');
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

files.forEach(file => {
  const fileUrl = baseUrl + file;
  const targetFile = path.join(targetDir, file);
  
  https.get(fileUrl, (res) => {
    const stream = fs.createWriteStream(targetFile);
    res.pipe(stream);
    stream.on('finish', () => {
        stream.close();
        console.log('Downloaded', file);
    });
  }).on('error', (err) => {
    console.error('Error downloading', file, err);
  });
});
