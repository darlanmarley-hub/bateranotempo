import { Jimp } from 'jimp';

async function analyzeImage() {
  const image = await Jimp.read('image.jpg');
  const width = image.bitmap.width;
  const height = image.bitmap.height;
  
  console.log(`Image size: ${width}x${height}`);
  
  // Find dark pixels in the middle row
  const middleY = Math.floor(height * 0.42);
  let darkPixels = [];
  for (let x = 0; x < width; x++) {
    const color = image.getPixelColor(x, middleY);
    const r = (color >> 24) & 255;
    const g = (color >> 16) & 255;
    const b = (color >> 8) & 255;
    const brightness = (r + g + b) / 3;
    if (brightness < 100) {
      darkPixels.push(x);
    }
  }
  
  // Group contiguous dark pixels
  let blobs = [];
  let currentBlob = [];
  for (let x of darkPixels) {
    if (currentBlob.length === 0 || x === currentBlob[currentBlob.length - 1] + 1) {
      currentBlob.push(x);
    } else {
      blobs.push(currentBlob);
      currentBlob = [x];
    }
  }
  if (currentBlob.length > 0) blobs.push(currentBlob);
  
  // Find centers of large blobs (note heads)
  let centers = blobs.filter(b => b.length > 5).map(b => {
    const sum = b.reduce((a, c) => a + c, 0);
    return sum / b.length;
  });
  
  console.log(`Found ${centers.length} blobs`);
  console.log(centers.map(c => (c / width * 100).toFixed(2)));
}

analyzeImage().catch(console.error);
