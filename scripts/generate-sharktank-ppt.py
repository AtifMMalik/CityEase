from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

# CityEase Brand Palette
NAVY = RGBColor(0x0B, 0x3D, 0x5C)
NAVY_DARK = RGBColor(0x06, 0x22, 0x35)
TEAL = RGBColor(0x0F, 0x9D, 0x8A)
TEAL_SOFT = RGBColor(0xE6, 0xF6, 0xF3)
TERRACOTTA = RGBColor(0xBA, 0x5E, 0x3E)
TERRA_SOFT = RGBColor(0xFB, 0xEE, 0xE8)
AMBER = RGBColor(0xE8, 0xA3, 0x17)
AMBER_SOFT = RGBColor(0xFD, 0xF5, 0xE3)
RED = RGBColor(0xD6, 0x40, 0x45)
RED_SOFT = RGBColor(0xFC, 0xEB, 0xEC)
BG = RGBColor(0xF7, 0xF9, 0xFA)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
INK = RGBColor(0x15, 0x1A, 0x20)
MUTED = RGBColor(0x52, 0x60, 0x6D)
BORDER = RGBColor(0xDC, 0xE3, 0xEA)
SLATE_SOFT = RGBColor(0xEB, 0xF2, 0xF6)

FONT = "Inter"

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]


def set_bg(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def rect(slide, x, y, w, h, fill=None, line=None, lw=0, rounded=False, radius=0.06):
    t = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    s = slide.shapes.add_shape(t, Inches(x), Inches(y), Inches(w), Inches(h))
    if rounded:
        s.adjustments[0] = radius
    if fill is None:
        s.fill.background()
    else:
        s.fill.solid()
        s.fill.fore_color.rgb = fill
    if line is None or lw == 0:
        s.line.fill.background()
    else:
        s.line.color.rgb = line
        s.line.width = Pt(lw)
    s.shadow.inherit = False
    return s


def oval(slide, x, y, w, h, fill, line=None, lw=0):
    s = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x), Inches(y), Inches(w), Inches(h))
    s.fill.solid()
    s.fill.fore_color.rgb = fill
    if line and lw > 0:
        s.line.color.rgb = line
        s.line.width = Pt(lw)
    else:
        s.line.fill.background()
    s.shadow.inherit = False
    return s


def txt(slide, x, y, w, h, content, size=16, bold=False, color=INK,
        align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.TOP, line_spacing=1.18, italic=False):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = Inches(0)
    tf.vertical_anchor = valign
    p = tf.paragraphs[0]
    p.alignment = align
    p.line_spacing = line_spacing
    r = p.add_run()
    r.text = content
    r.font.name = FONT
    r.font.size = Pt(size)
    r.font.bold = bold
    r.font.italic = italic
    r.font.color.rgb = color
    return tb


def notes(slide, script):
    slide.notes_slide.notes_text_frame.text = script


def chrome(slide, eyebrow, stamp, title):
    set_bg(slide, BG)
    rect(slide, 0, 0, 13.333, 0.09, NAVY)
    rect(slide, 0, 0, 3.8, 0.09, TEAL)
    txt(slide, 0.80, 0.44, 6.0, 0.3, eyebrow.upper(), size=11, bold=True, color=TEAL)
    rect(slide, 11.20, 0.40, 1.33, 0.34, SLATE_SOFT, rounded=True, radius=0.45)
    txt(slide, 11.20, 0.40, 1.33, 0.34, stamp, size=10.5, bold=True, color=NAVY,
        align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
    txt(slide, 0.80, 0.82, 11.7, 0.85, title, size=35, bold=True, color=NAVY, line_spacing=1.08)
    rect(slide, 0.80, 6.95, 11.73, 0.015, BORDER)
    txt(slide, 0.80, 7.05, 5.5, 0.28, "CityEase  ·  Shark Tank 1-Minute Pitch", size=9.5, color=MUTED)


def page(slide, n, dark=False):
    txt(slide, 11.53, 7.05, 1.0, 0.28, f"{n} / 6", size=9.5, bold=True,
        color=RGBColor(0x94, 0xB8, 0xCC) if dark else MUTED, align=PP_ALIGN.RIGHT)


# ==============================================================================
# SLIDE 1 — THE HOOK (0:00 – 0:08)
# ==============================================================================
s1 = prs.slides.add_slide(BLANK)
set_bg(s1, NAVY_DARK)

# Dramatic diagonal accent stripe (visual energy for Shark Tank opener)
rect(s1, 0, 0, 0.22, 7.5, TEAL)
rect(s1, 10.65, 1.25, 0.06, 5.0, RGBColor(0x18, 0x4A, 0x68))

# Subtle right visual rings (radar/pulse symbolizing live civic connection)
for r_sz, r_col in [(2.6, RGBColor(0x10, 0x38, 0x52)), (1.75, RGBColor(0x13, 0x47, 0x66)), (0.95, TEAL)]:
    oval(s1, 11.98 - r_sz / 2, 3.75 - r_sz / 2, r_sz, r_sz, r_col)
oval(s1, 11.86, 3.63, 0.24, 0.24, WHITE)

# Eyebrow badge
rect(s1, 0.95, 1.35, 3.10, 0.40, RGBColor(0x12, 0x43, 0x61), rounded=True, radius=0.45)
txt(s1, 0.95, 1.35, 3.10, 0.40, "THE HOOK  ·  0:00 – 0:08", size=10.5, bold=True,
    color=RGBColor(0x8D, 0xEC, 0xDD), align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)

# Billboard Question
txt(s1, 0.95, 2.15, 9.2, 2.35,
    "Why is reporting a pothole\nharder than ordering\na pizza?",
    size=52, bold=True, color=WHITE, line_spacing=1.10)

rect(s1, 0.95, 4.92, 1.85, 0.07, TEAL)

txt(s1, 0.95, 5.26, 8.6, 0.85,
    "Sharks, meet CityEase — turning a tedious, broken citizen\nchore into a 30-second, fully tracked experience.",
    size=20, color=RGBColor(0xCB, 0xDF, 0xEB), line_spacing=1.32)

txt(s1, 0.95, 6.95, 6.0, 0.3, "CityEase  ·  Jammu City Live Demo", size=11,
    color=RGBColor(0x7F, 0xA8, 0xC0))
page(s1, 1, dark=True)

notes(s1,
      "[0:00–0:08 | 8 sec — Smile, pause on the question!]\n"
      "\"Sharks — why is reporting a pothole or a garbage dump harder than ordering a pizza? "
      "Today I built CityEase to fix exactly that.\"")


# ==============================================================================
# SLIDE 2 — THE PAIN (0:08 – 0:18)
# ==============================================================================
s2 = prs.slides.add_slide(BLANK)
chrome(s2, "The Pain", "0:08 – 0:18", "Dealing with the government\nis exhausting & opaque.")

pains = [
    ("01", "WHERE DO I GO?", "Maze of Portals & Offices",
     "Different helpline, form, or ward office for garbage, roads, crime, and corruption.",
     RED, RED_SOFT),
    ("02", "SUBMITTED… NOW WHAT?", "The Black-Hole Effect",
     "No ticket ID. No status bar. Citizens chase officials repeatedly just to ask if anyone read it.",
     AMBER, AMBER_SOFT),
    ("03", "SILENT & TOO LATE", "Zero Timely Feedback",
     "No replies, no proof of fix, and critical alerts like power cuts or ambulances arrive late.",
     TERRACOTTA, TERRA_SOFT),
]

cw, gap = 3.64, 0.405
for i, (num, tag, head, desc, c, soft) in enumerate(pains):
    cx = 0.80 + i * (cw + gap)
    cy = 2.45
    rect(s2, cx, cy, cw, 3.35, WHITE, BORDER, 1.2, rounded=True, radius=0.05)
    rect(s2, cx, cy, cw, 0.14, c)
    # Huge watermark number
    txt(s2, cx + 0.30, cy + 0.32, 1.2, 0.72, num, size=42, bold=True, color=soft)
    rect(s2, cx + 0.30, cy + 1.12, 1.75, 0.32, soft, rounded=True, radius=0.35)
    txt(s2, cx + 0.30, cy + 1.12, 1.75, 0.32, tag, size=9.5, bold=True, color=c,
        align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
    txt(s2, cx + 0.30, cy + 1.60, cw - 0.60, 0.46, head, size=20, bold=True, color=INK)
    txt(s2, cx + 0.30, cy + 2.16, cw - 0.60, 0.95, desc, size=13.5, color=MUTED, line_spacing=1.32)

# Punchline bar
rect(s2, 0.80, 6.08, 11.73, 0.62, NAVY, rounded=True, radius=0.14)
txt(s2, 0.80, 6.08, 11.73, 0.62,
    "Result:  Citizens stop reporting.   Issues pile up.   Trust in the governing body drops.",
    size=15, bold=True, color=WHITE, align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)

page(s2, 2)
notes(s2,
      "[0:08–0:18 | 10 sec — Speak with energy]\n"
      "\"For an ordinary citizen, dealing with the governing body is painful. "
      "You don't know which department handles what, you submit a complaint into a black hole with no tracking, "
      "and you never know if anything got fixed. So people just stop reporting.\"")


# ==============================================================================
# SLIDE 3 — THE AHA: BEFORE VS AFTER (0:18 – 0:28)
# ==============================================================================
s3 = prs.slides.add_slide(BLANK)
chrome(s3, "The Solution", "0:18 – 0:28", "CityEase makes governance\none tap to submit, one glance to track.")

# Left: OLD WAY (muted gray card)
rect(s3, 0.80, 2.38, 5.15, 4.10, RGBColor(0xEE, 0xF0, 0xF2), BORDER, 1.2, rounded=True, radius=0.05)
txt(s3, 1.15, 2.66, 4.4, 0.36, "BEFORE  ·  THE TEDIOUS WAY", size=11.5, bold=True, color=MUTED)
old_steps = [
    "Hunt for the right department website",
    "Fill a long form from scratch",
    "No confirmation or real tracking ID",
    "Call or visit the office to follow up",
    "No proof the problem was fixed",
]
oy = 3.25
for step in old_steps:
    oval(s3, 1.18, oy + 0.08, 0.24, 0.24, RGBColor(0xC5, 0xCD, 0xD5))
    txt(s3, 1.18, oy + 0.06, 0.24, 0.26, "×", size=13, bold=True, color=WHITE,
        align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
    txt(s3, 1.56, oy, 4.1, 0.42, step, size=14.5, color=MUTED)
    oy += 0.59

# Center arrow
arr = s3.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(6.22), Inches(4.12), Inches(0.88), Inches(0.58))
arr.fill.solid()
arr.fill.fore_color.rgb = TEAL
arr.line.fill.background()

# Right: CITYEASE (crisp bold teal-topped card)
rect(s3, 7.38, 2.38, 5.15, 4.10, WHITE, TEAL, 2.2, rounded=True, radius=0.05)
rect(s3, 7.38, 2.38, 5.15, 0.14, TEAL)
txt(s3, 7.73, 2.68, 4.4, 0.36, "WITH CITYEASE  ·  30 SECONDS", size=11.5, bold=True, color=TEAL)
new_steps = [
    "One installable app for every civic need",
    "Snap photo + auto GPS — zero guesswork",
    "Instant ticket ID, live status & 2-way chat",
    "Auto-routed to the exact ward, police or Vigilance",
    "Verified closure with 'after' photo & 1–5 rating",
]
ny = 3.25
for step in new_steps:
    oval(s3, 7.76, ny + 0.08, 0.24, 0.24, TEAL)
    txt(s3, 7.76, ny + 0.06, 0.24, 0.26, "✓", size=12, bold=True, color=WHITE,
        align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
    txt(s3, 8.14, ny, 4.1, 0.42, step, size=14.5, bold=True, color=INK)
    ny += 0.59

page(s3, 3)
notes(s3,
      "[0:18–0:28 | 10 sec]\n"
      "\"CityEase replaces that entire mess with one installable mobile app. "
      "Snap a photo, location attaches automatically, we route it to the exact right department, "
      "and give you a live tracking ticket — from submitted all the way to photo-verified closure.\"")


# ==============================================================================
# SLIDE 4 — ONE APP, EVERY NEED + REAL MAGIC (0:28 – 0:42)
# ==============================================================================
s4 = prs.slides.add_slide(BLANK)
chrome(s4, "How It Works", "0:28 – 0:42", "One citizen app. One command center.\nOne API for departments.")

# 3 clean horizontal flow bands
bands = [
    ("CITIZENS", "Mobile PWA  (/)", TERRACOTTA,
     "Grievances  ·  CleanSpot (garbage + 'Me too' dedup)  ·  SafeReport (crime & anonymous bribery)  ·  Power & Weather Alerts  ·  Offline Queue"),
    ("GOVERNING BODY", "Dashboard  (/admin)", NAVY,
     "Review, reply & forward tickets  ·  Auto-notify citizens  ·  Jammu hotspot map (bright red = more complaints)  ·  AI Priority Recommendations"),
    ("DEPARTMENTS", "REST API  (/api/v1/gov)", TEAL,
     "Plugs straight into existing govt infrastructure  ·  Scoped API keys  ·  9 endpoints + Swagger docs  ·  HMAC-signed webhooks"),
]

by = 2.38
for idx, (label, route, col, detail) in enumerate(bands):
    rect(s4, 0.80, by, 11.73, 1.05, WHITE, BORDER, 1.2, rounded=True, radius=0.10)
    rect(s4, 0.80, by, 2.55, 1.05, col)
    txt(s4, 0.95, by + 0.22, 2.25, 0.34, label, size=14, bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    txt(s4, 0.95, by + 0.56, 2.25, 0.28, route, size=11, color=RGBColor(0xE8, 0xF2, 0xF7), align=PP_ALIGN.CENTER)
    txt(s4, 3.65, by, 8.58, 1.05, detail, size=14.5, color=INK, valign=MSO_ANCHOR.MIDDLE, line_spacing=1.28)
    by += 1.20

# Spotlight strip: Green Corridor Secret Sauce
rect(s4, 0.80, 6.02, 11.73, 0.72, RED_SOFT, RED, 1.4, rounded=True, radius=0.14)
oval(s4, 1.04, 6.19, 0.38, 0.38, RED)
txt(s4, 1.04, 6.19, 0.38, 0.38, "+", size=18, bold=True, color=WHITE,
    align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
txt(s4, 1.58, 6.02, 10.65, 0.72,
    "HERO FEATURE — Ambulance Green Corridor:  10s live GPS alerts ONLY drivers ahead (2-min look-ahead zone) to give way. Zero spam.",
    size=13.5, bold=True, color=RGBColor(0x8E, 0x22, 0x26), valign=MSO_ANCHOR.MIDDLE)

page(s4, 4)
notes(s4,
      "[0:28–0:42 | 14 sec]\n"
      "\"It connects three ends in real time. Citizens get grievances, garbage CleanSpot, crime and anonymous bribery reporting, plus power and weather alerts — all in one app. "
      "The governing body gets one dashboard to track, reply, see Jammu hotspots, and get AI priorities. "
      "Departments plug in through our REST API. "
      "And our hero feature — Ambulance Green Corridor — alerts only people two minutes ahead of a live ambulance to clear the lane.\"")


# ==============================================================================
# SLIDE 5 — PROOF IT'S REAL (0:42 – 0:52)
# ==============================================================================
s5 = prs.slides.add_slide(BLANK)
chrome(s5, "Built & Working Today", "0:42 – 0:52", "Not a concept deck.\nA live working system in Jammu.")

proof = [
    ("240", "Live Seeded\nJammu Reports", "Clustered across Gandhi Nagar,\nRaghunath Bazaar & Bikram Chowk.", TERRACOTTA),
    ("AI", "Live Priority\nAdvisor", "Ranks overdue SLAs & top hotspots\nso officials act on what matters first.", NAVY),
    ("₹0", "Paid API\nKeys Needed", "OpenStreetMap, OSRM, Open-Meteo\n& local AI scoring engine.", TEAL),
    ("13/13", "Security & Geo\nTests Passing", "Bribery blocked from police, anonymous\nidentities stripped, corridor math verified.", RGBColor(0x4F, 0x75, 0x66)),
]

pw, pgap = 2.75, 0.24
for idx, (big, sub, desc, c) in enumerate(proof):
    px = 0.80 + idx * (pw + pgap)
    py = 2.55
    rect(s5, px, py, pw, 3.15, WHITE, BORDER, 1.2, rounded=True, radius=0.06)
    rect(s5, px, py, pw, 0.14, c)
    txt(s5, px + 0.28, py + 0.42, pw - 0.56, 0.80, big, size=46, bold=True, color=c)
    txt(s5, px + 0.28, py + 1.32, pw - 0.56, 0.62, sub, size=16.5, bold=True, color=INK, line_spacing=1.18)
    rect(s5, px + 0.28, py + 2.04, pw - 0.56, 0.02, BORDER)
    txt(s5, px + 0.28, py + 2.18, pw - 0.56, 0.78, desc, size=12, color=MUTED, line_spacing=1.30)

# Real AI snapshot ribbon
rect(s5, 0.80, 6.02, 11.73, 0.68, SLATE_SOFT, rounded=True, radius=0.14)
txt(s5, 1.05, 6.02, 11.23, 0.68,
    "LIVE AI SNAPSHOT:   CRITICAL 94/100 → Clear 11 overdue tickets   ·   HIGH 91/100 → Deploy squad to Jewel Chowk (18 open)",
    size=12.5, bold=True, color=NAVY, align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)

page(s5, 5)
notes(s5,
      "[0:42–0:52 | 10 sec]\n"
      "\"This isn't a Figma mockup. It's running live right now with 240 Jammu reports, "
      "a live AI Priority Advisor telling officials exactly which overdue tickets and hotspots to hit first, "
      "zero paid API costs, and 13 out of 13 security and geometry tests passing.\"")


# ==============================================================================
# SLIDE 6 — THE SHARK TANK CLOSE (0:52 – 1:00)
# ==============================================================================
s6 = prs.slides.add_slide(BLANK)
set_bg(s6, NAVY_DARK)
rect(s6, 0, 0, 0.22, 7.5, TEAL)

txt(s6, 0.95, 1.25, 6.0, 0.34, "THE CLOSE  ·  0:52 – 1:00", size=11, bold=True, color=RGBColor(0x8D, 0xEC, 0xDD))
txt(s6, 0.95, 1.85, 11.2, 2.0,
    "Citizens shouldn't fight\nthe system just to\nfix their street.",
    size=52, bold=True, color=WHITE, line_spacing=1.10)

rect(s6, 0.95, 4.45, 2.0, 0.07, AMBER)

txt(s6, 0.95, 4.82, 9.6, 0.85,
    "CityEase turns frustration into accountability — one app to report,\none dashboard to resolve, one API to scale to every city.",
    size=20, color=RGBColor(0xCB, 0xDF, 0xEB), line_spacing=1.32)

rect(s6, 0.95, 6.02, 11.4, 0.72, RGBColor(0x11, 0x41, 0x5E), rounded=True, radius=0.18)
txt(s6, 1.28, 6.02, 5.2, 0.72, "Thank you.  Let's build better cities.", size=18, bold=True,
    color=WHITE, valign=MSO_ANCHOR.MIDDLE)
txt(s6, 6.60, 6.02, 5.45, 0.72, "App: /   ·   Gov Console: /admin   ·   API Docs: /api/docs",
    size=12.5, bold=True, color=RGBColor(0x9E, 0xE8, 0xDC), align=PP_ALIGN.RIGHT, valign=MSO_ANCHOR.MIDDLE)

page(s6, 6, dark=True)
notes(s6,
      "[0:52–1:00 | 8 sec — Slow down, finish strong & smile]\n"
      "\"Citizens shouldn't have to fight the system just to get a street fixed. "
      "CityEase turns frustration into accountability — and it's ready to scale to every city today. "
      "Thank you, Sharks!\"")

from pathlib import Path
out = str(Path(__file__).resolve().parent.parent / "docs" / "CityEase-SharkTank-Pitch.pptx")
prs.save(out)
print("Saved:", out, "| Slides:", len(prs.slides))
