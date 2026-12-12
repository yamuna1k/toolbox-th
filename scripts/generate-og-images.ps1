# สร้างภาพสำหรับแชร์ลิงก์ (Open Graph 1200x630) และไอคอน
#   public/og-default.png          ภาพเริ่มต้นของทุกหน้า
#   public/og/<slug>.png           ภาพของแต่ละเครื่องมือ (อ่านชื่อ/คำอธิบายจาก src/tools/<slug>/meta.ts)
#   public/apple-touch-icon.png    ไอคอน 180x180 สำหรับ iOS / หน้าจอหลัก
# ใช้ System.Drawing ที่มากับ Windows ไม่ต้องติดตั้งอะไรเพิ่ม
# รันใหม่ทุกครั้งที่เพิ่มเครื่องมือหรือแก้ชื่อเครื่องมือ (registry.test.ts จะเตือนถ้าภาพไม่ครบ):
#   powershell -ExecutionPolicy Bypass -File scripts/generate-og-images.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$public = Join-Path $root 'public'
$ogDir = Join-Path $public 'og'
New-Item -ItemType Directory -Force $ogDir | Out-Null

$fontName = 'Leelawadee UI'
function New-Font([int]$size, [string]$style = 'Regular') {
  New-Object System.Drawing.Font $fontName, $size, ([System.Drawing.FontStyle]::$style), ([System.Drawing.GraphicsUnit]::Pixel)
}
$white = [System.Drawing.Brushes]::White
$soft = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 199, 210, 254))
$pillBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(56, 255, 255, 255))

function New-Canvas([int]$w, [int]$h) {
  $bmp = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.TextRenderingHint = 'AntiAliasGridFit'
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Point 0, 0), (New-Object System.Drawing.Point $w, $h), ([System.Drawing.Color]::FromArgb(255, 49, 46, 129)), ([System.Drawing.Color]::FromArgb(255, 67, 56, 202))
  $g.FillRectangle($bg, 0, 0, $w, $h)
  $bg.Dispose()
  return @($bmp, $g)
}

# โลโก้ตาราง 2x2 (เหมือน favicon)
function Draw-Logo($g, [float]$x, [float]$y, [float]$cell, [float]$gap, [float]$stroke) {
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), $stroke
  foreach ($dx in 0, 1) { foreach ($dy in 0, 1) {
    $g.DrawRectangle($pen, $x + $dx * ($cell + $gap), $y + $dy * ($cell + $gap), $cell, $cell)
  } }
  $pen.Dispose()
}

function Save-Png($bmp, $g, [string]$path) {
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  Write-Output "saved $([IO.Path]::GetFileName($path))"
}

# ---------- ภาพเริ่มต้น ----------
$bmp, $g = New-Canvas 1200 630
Draw-Logo $g 96 120 60 20 9
$g.DrawString('ToolBox TH', (New-Font 84 'Bold'), $white, 90, 300)
$g.DrawString('เครื่องมือออนไลน์ฟรี ใช้ง่าย ไม่ต้องสมัคร', (New-Font 46), $white, 92, 410)
$g.DrawString('คำนวณ • แปลงหน่วย • การเงิน • เครื่องมือประจำวัน', (New-Font 32), $soft, 94, 500)
Save-Png $bmp $g (Join-Path $public 'og-default.png')

# ---------- ไอคอน iOS ----------
$bmp, $g = New-Canvas 180 180
Draw-Logo $g 42 42 40 16 7
Save-Png $bmp $g (Join-Path $public 'apple-touch-icon.png')

# ---------- ภาพของแต่ละเครื่องมือ ----------
function Read-Utf8([string]$path) { [IO.File]::ReadAllText($path, [Text.Encoding]::UTF8) }

$categoryNames = @{}
$catSource = Read-Utf8 (Join-Path $root 'src\tools\categories.ts')
foreach ($m in [regex]::Matches($catSource, "id:\s*'(\w+)'[\s\S]*?name:\s*'([^']+)'")) {
  $categoryNames[$m.Groups[1].Value] = $m.Groups[2].Value
}

$titleFont = New-Font 76 'Bold'
$summaryFont = New-Font 38
$smallFont = New-Font 30
$brandFont = New-Font 40 'Bold'

# GDI+ ตัดคำภาษาไทยกลางคำได้ จึงตัดบรรทัดเองที่ช่องว่าง (ข้อความไทยในเว็บเว้นวรรคระหว่างวลีอยู่แล้ว)
function Get-Lines($g, [string]$text, $font, [float]$maxWidth) {
  $lines = New-Object System.Collections.Generic.List[string]
  $current = ''
  foreach ($word in $text -split ' ') {
    $candidate = if ($current) { "$current $word" } else { $word }
    if ($current -and $g.MeasureString($candidate, $font).Width -gt $maxWidth) {
      $lines.Add($current); $current = $word
    } else { $current = $candidate }
  }
  if ($current) { $lines.Add($current) }
  return , $lines
}

$manifest = [ordered]@{}
$metas = Get-ChildItem (Join-Path $root 'src\tools') -Directory | ForEach-Object { Join-Path $_.FullName 'meta.ts' } | Where-Object { Test-Path $_ }
foreach ($metaPath in $metas) {
  $src = Read-Utf8 $metaPath
  $slug = [regex]::Match($src, "slug:\s*'([^']+)'").Groups[1].Value
  $name = [regex]::Match($src, "name:\s*'([^']+)'").Groups[1].Value
  $summary = [regex]::Match($src, "summary:\s*'([^']+)'").Groups[1].Value
  $category = $categoryNames[[regex]::Match($src, "category:\s*'(\w+)'").Groups[1].Value]
  if (-not $slug -or -not $name -or -not $summary) { throw "อ่าน slug/name/summary จาก $metaPath ไม่ได้" }

  $bmp, $g = New-Canvas 1200 630
  Draw-Logo $g 90 78 22 8 4
  $g.DrawString('ToolBox TH', $brandFont, $white, 160, 70)

  if ($category) {
    $size = $g.MeasureString($category, $smallFont)
    $pill = New-Object System.Drawing.Drawing2D.GraphicsPath
    $px = 90; $py = 180; $pw = $size.Width + 36; $ph = 52; $r = 26
    $pill.AddArc($px, $py, $r * 2, $ph, 90, 180)
    $pill.AddArc($px + $pw - $r * 2, $py, $r * 2, $ph, 270, 180)
    $pill.CloseFigure()
    $g.FillPath($pillBrush, $pill)
    $g.DrawString($category, $smallFont, $white, $px + 18, $py + 6)
  }

  # ชื่อเครื่องมือภาษาไทยมักไม่มีช่องว่าง → ลดขนาดตัวอักษรจนพอดีความกว้างแทนการตัดบรรทัด
  $titleSize = 76
  $font = $titleFont
  while ($titleSize -gt 44 -and ((Get-Lines $g $name $font 1020) | Where-Object { $g.MeasureString($_, $font).Width -gt 1020 })) {
    $titleSize -= 4
    $font = New-Font $titleSize 'Bold'
  }
  $y = 268
  foreach ($line in (Get-Lines $g $name $font 1020)) { $g.DrawString($line, $font, $white, 86, $y); $y += [int]($titleSize * 1.37) }
  $y += 20
  foreach ($line in (Get-Lines $g $summary $summaryFont 1020)) { $g.DrawString($line, $summaryFont, $soft, 90, $y); $y += 56 }
  if ($y -gt 610) { Write-Warning "$slug : ข้อความยาวเกินภาพ ควรย่อ summary" }
  Save-Png $bmp $g (Join-Path $ogDir "$slug.png")
  $manifest[$slug] = [ordered]@{ name = $name; summary = $summary }
}

# บันทึกว่าภาพสร้างจากข้อความใด — registry.test.ts เทียบกับ meta.ts เพื่อจับภาพที่ล้าสมัย
$json = $manifest | ConvertTo-Json -Depth 3
[IO.File]::WriteAllText((Join-Path $root 'scripts\og-images.json'), $json + "`n", (New-Object Text.UTF8Encoding $false))
Write-Output 'saved og-images.json'
