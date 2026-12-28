# Windows icon encoder. Preserve the portrait's alpha at every size.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$source = [Drawing.Image]::FromFile((Join-Path $PSScriptRoot 'portrait.png'))
$sizes = 16,24,32,48,64,128,256
$frames = @{}
try {
    if ($source.Width -ne $source.Height) { throw 'Expected a square source' }
    foreach ($size in $sizes) {
        $frame = [Drawing.Bitmap]::new($size,$size,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $graphics = [Drawing.Graphics]::FromImage($frame)
        $png = [IO.MemoryStream]::new()
        try {
            $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $graphics.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::Half
            $graphics.CompositingMode = [Drawing.Drawing2D.CompositingMode]::SourceCopy
            $graphics.DrawImage($source,0,0,$size,$size)
            $frame.Save($png,[Drawing.Imaging.ImageFormat]::Png)
            $frames[$size] = $png.ToArray()
        } finally {
            $png.Dispose()
            $graphics.Dispose()
            $frame.Dispose()
        }
    }
} finally {
    $source.Dispose()
}
[IO.File]::WriteAllBytes((Join-Path $PSScriptRoot 'icon.png'),$frames[256])
[IO.File]::WriteAllBytes((Join-Path $PSScriptRoot '../assets/art/portrait-icon.png'),$frames[48])
$ico = [IO.BinaryWriter]::new([IO.File]::Create((Join-Path $PSScriptRoot 'icon.ico')))
try {
    $ico.Write([uint16]0)
    $ico.Write([uint16]1)
    $ico.Write([uint16]$sizes.Count)
    $offset = 6 + 16*$sizes.Count
    foreach ($size in $sizes) {
        $ico.Write([byte]($size % 256))
        $ico.Write([byte]($size % 256))
        $ico.Write([uint16]0)
        $ico.Write([uint16]1)
        $ico.Write([uint16]32)
        $ico.Write([uint32]$frames[$size].Length)
        $ico.Write([uint32]$offset)
        $offset += $frames[$size].Length
    }
    foreach ($size in $sizes) { $ico.Write([byte[]]$frames[$size]) }
} finally {
    $ico.Dispose()
}
