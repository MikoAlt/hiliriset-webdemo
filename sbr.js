function calculateSBR(grayMat, signalMask, backgroundMask) {
  if (!grayMat || !signalMask || !backgroundMask) return null;
  if (grayMat.type() !== cv.CV_8UC1 &&
      grayMat.type() !== cv.CV_8U) return null;
  if (signalMask.type() !== cv.CV_8UC1 &&
      signalMask.type() !== cv.CV_8U) return null;
  if (backgroundMask.type() !== cv.CV_8UC1 &&
      backgroundMask.type() !== cv.CV_8U) return null;

  const signalMean = cv.mean(grayMat, signalMask);
  const bgMean = cv.mean(grayMat, backgroundMask);
  const bgStdDev = new cv.Mat();
  const bgMeanOut = new cv.Mat();
  cv.meanStdDev(grayMat, bgMeanOut, bgStdDev, backgroundMask);

  const sbr = bgStdDev.data64F[0] !== 0
    ? (signalMean[0] - bgMean[0]) / bgStdDev.data64F[0]
    : Infinity;

  const result = {
    signalMean: signalMean[0],
    backgroundMean: bgMean[0],
    backgroundStd: bgStdDev.data64F[0],
    sbr: sbr
  };

  bgStdDev.delete();
  bgMeanOut.delete();
  return result;
}
