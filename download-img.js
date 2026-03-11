import fs from 'fs';
import https from 'https';

const imageUrl = 'https://www.dropbox.com/scl/fi/5jrt2jgc5h3ew99uh82bw/single-stroke-roll.jpeg?rlkey=1bm266ehck1w956kpbbklpqlc&st=oubalhon&raw=1';

https.get(imageUrl, (res) => {
  const file = fs.createWriteStream('image.jpg');
  res.pipe(file);
  file.on('finish', () => {
    console.log('Image downloaded');
  });
});
