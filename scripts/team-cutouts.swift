// Cuts the person out of each cover photo, so that their name can go BEHIND them.
// For each photo it writes a mask (white PNG, transparent where there is no person) and prints where
// the person and their face are. It uses the subject recognition of macOS: it only works on a Mac.
// scripts/team-cutouts.mjs compiles and runs it: npm run equipo:recortes
import CoreImage
import Foundation
import ImageIO
import Vision

let args = CommandLine.arguments
guard args.count > 2 else {
  FileHandle.standardError.write("uso: team-cutouts <carpeta de máscaras> foto…\n".data(using: .utf8)!)
  exit(2)
}
let outDir = URL(fileURLWithPath: args[1])
let note = { (text: String) in FileHandle.standardError.write((text + "\n").data(using: .utf8)!) }

let ctx = CIContext()
let srgb = CGColorSpace(name: CGColorSpace.sRGB)!
let round3 = { (v: CGFloat) -> Double in (Double(v) * 1000).rounded() / 1000 }
var meta: [String: Any] = [:]

for file in args.dropFirst(2) {
  let url = URL(fileURLWithPath: file), name = url.deletingPathExtension().lastPathComponent
  guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
        let raw = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
    note("no leo \(name)")
    continue
  }
  // The photo upright, as the browser shows it.
  let props = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [CFString: Any]
  let orientation = CGImagePropertyOrientation(rawValue: (props?[kCGImagePropertyOrientation] as? UInt32) ?? 1) ?? .up
  let upright = CIImage(cgImage: raw).oriented(orientation)
  guard let cg = ctx.createCGImage(upright, from: upright.extent) else { continue }

  let handler = VNImageRequestHandler(cgImage: cg, options: [:])
  let subject = VNGenerateForegroundInstanceMaskRequest()
  let faces = VNDetectFaceRectanglesRequest()
  do { try handler.perform([subject, faces]) } catch {
    note("fallo \(name): \(error.localizedDescription)")
    continue
  }

  var entry: [String: Any] = [:]
  // The biggest face, as fractions of the photo from the top left.
  if let face = (faces.results ?? []).max(by: { $0.boundingBox.width * $0.boundingBox.height < $1.boundingBox.width * $1.boundingBox.height }) {
    let b = face.boundingBox
    entry["face"] = [round3(b.minX), round3(1 - b.maxY), round3(b.width), round3(b.height)]
  }

  if let result = subject.results?.first, !result.allInstances.isEmpty,
     let buffer = try? result.generateScaledMaskForImage(forInstances: result.allInstances, from: handler) {
    // Where the person is (their box), reading the mask point by point.
    CVPixelBufferLockBaseAddress(buffer, .readOnly)
    let w = CVPixelBufferGetWidth(buffer), h = CVPixelBufferGetHeight(buffer), rowBytes = CVPixelBufferGetBytesPerRow(buffer)
    if let base = CVPixelBufferGetBaseAddress(buffer) {
      var x0 = w, y0 = h, x1 = -1, y1 = -1
      for y in stride(from: 0, to: h, by: 2) {
        let row = base.advanced(by: y * rowBytes).assumingMemoryBound(to: Float32.self)
        for x in stride(from: 0, to: w, by: 2) where row[x] > 0.5 {
          if x < x0 { x0 = x }
          if x > x1 { x1 = x }
          if y < y0 { y0 = y }
          if y > y1 { y1 = y }
        }
      }
      if x1 >= 0 {
        entry["box"] = [round3(CGFloat(x0) / CGFloat(w)), round3(CGFloat(y0) / CGFloat(h)), round3(CGFloat(x1 - x0) / CGFloat(w)), round3(CGFloat(y1 - y0) / CGFloat(h))]
      }
    }
    CVPixelBufferUnlockBaseAddress(buffer, .readOnly)

    // The mask as a white image whose transparency is the cut-out, 900 px at most.
    let alpha = CIImage(cvPixelBuffer: buffer).applyingFilter("CIColorMatrix", parameters: [
      "inputRVector": CIVector(x: 0, y: 0, z: 0, w: 0),
      "inputGVector": CIVector(x: 0, y: 0, z: 0, w: 0),
      "inputBVector": CIVector(x: 0, y: 0, z: 0, w: 0),
      "inputAVector": CIVector(x: 1, y: 0, z: 0, w: 0),
      "inputBiasVector": CIVector(x: 1, y: 1, z: 1, w: 0),
    ])
    let scale = min(1, 900 / CGFloat(max(w, h)))
    let small = alpha.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
    let png = outDir.appendingPathComponent(name + ".png")
    do {
      try ctx.writePNGRepresentation(of: small, to: png, format: .RGBA8, colorSpace: srgb)
      meta[name] = entry
    } catch { note("no escribo la máscara de \(name): \(error.localizedDescription)") }
  }
  if meta[name] == nil { note("\(name): no encuentro a nadie que recortar") }
}

FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: meta, options: [.sortedKeys]))
