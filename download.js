import fs from 'fs';
import https from 'https';

const audioUrl = 'https://www.dropbox.com/scl/fi/i5dfd0u91041t515ulkv2/Single-Stroke-Roll.mp3?rlkey=vurrygnmrlyvncsic7c14e5v0&st=d0k330ae&raw=1';

https.get(audioUrl, (res) => {
  const file = fs.createWriteStream('audio.mp3');
  res.pipe(file);
  file.on('finish', () => {
    console.log('Audio downloaded');
  });
});
