from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

# Design system palette (matches CityEase UI)
NAVY = RGBColor(0x0B, 0x3D, 0x5C)
NAVY_DARK = RGBColor(0x08, 0x2B, 0x42)
NAVY_CARD = RGBColor(0x1C, 0x29, 0x4A)
TEAL = RGBColor(0x0F, 0x9D, 0x8A)
TEAL_SOFT = RGBColor(0xE6, 0xF6, 0xF3)
SAGE = RGBColor(0x4F, 0x75, 0x66)
TERRACOTTA = RGBColor(0xBA, 0x5E, 0x3E)
SAND = RGBColor(0xEA, 0xE5, 0xD9)
AMBER = RGBColor(0xE8, 0xA3, 0x17)
AMBER_SOFT = RGBColor(0xFD, 0xF5, 0xE3)
RED = RGBColor(0xD6, 0x40, 0x45)
RED_SOFT = RGBColor(0xFC, 0xEB, 0xEC)
BG = RGBColor(0xF7, 0xF9, 0xFA)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
INK = RGBColor(0x17, 0x20, 0x2A)
MUTED = RGBColor(0x52, 0x60, 0x6D)
BORDER = RGBColor(0xDC, 0xE3, 0xEA)
SLATE_LIGHT = RGBColor(0xEB, 0xF2, 0xF6)

FONT = "Inter"

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]


def set_bg(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_rect(slide, x, y, w, h, fill_color, line_color=None, line_pt=0, rounded=False, radius=0.06):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    s = slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
    if rounded:
        s.adjustments[0] = radius
    if fill_color is None:
        s.fill.background()
    else:
        s.fill.solid()
        s.fill.fore_color.rgb = fill_color
    if line_color is None or line_pt == 0:
        s.line.fill.background()
    else:
        s.line.color.rgb = line_color
        s.line.width = Pt(line_pt)
    s.shadow.inherit = False
    return s


def add_oval(slide, x, y, w, h, fill_color, line_color=None, line_pt=0):
    s = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x), Inches(y), Inches(w), Inches(h))
    s.fill.solid()
    s.fill.fore_color.rgb = fill_color
    if line_color and line_pt > 0:
        s.line.color.rgb = line_color
        s.line.width = Pt(line_pt)
    else:
        s.line.fill.background()
    s.shadow.inherit = False
    return s


def add_text(
    slide, x, y, w, h, text, size=16, bold=False, color=INK,
    align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.TOP, font=FONT, line_spacing=1.18
):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0)
    tf.margin_right = Inches(0)
    tf.margin_top = Inches(0)
    tf.margin_bottom = Inches(0)
    tf.vertical_anchor = valign
    p = tf.paragraphs[0]
    p.alignment = align
    p.line_spacing = line_spacing
    run = p.add_run()
    run.text = text
    run.font.name = font
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    return tb


def add_notes(slide, script):
    notes = slide.notes_slide
    notes.notes_text_frame.text = script


def add_slide_chrome(slide, section_label, timing_label, title, subtitle=None):
    set_bg(slide, BG)
    # Top slim accent bar
    add_rect(slide, 0, 0, 13.333, 0.08, NAVY)
    add_rect(slide, 0, 0, 3.6, 0.08, TEAL)
    # Section eyebrow + timing pill
    add_text(slide, 0.75, 0.42, 6.0, 0.3, section_label.upper(), size=11, bold=True, color=TEAL)
    pill = add_rect(slide, 11.15, 0.38, 1.43, 0.34, SLATE_LIGHT, rounded=True, radius=0.4)
    add_text(slide, 11.15, 0.38, 1.43, 0.34, timing_label, size=10.5, bold=True, color=NAVY,
             align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
    # Title
    add_text(slide, 0.75, 0.76, 11.6, 0.65, title, size=32, bold=True, color=NAVY)
    if subtitle:
        add_text(slide, 0.75, 1.40, 10.5, 0.38, subtitle, size=14.5, color=MUTED)
    # Subtle footer
    add_rect(slide, 0.75, 6.96, 11.83, 0.015, BORDER)
    add_text(slide, 0.75, 7.05, 5.0, 0.28, "CityEase  ·  Good Citizen E-Governance Platform", size=9.5, color=MUTED)


def add_page_num(slide, num, total=6, dark=False):
    add_text(slide, 11.58, 7.05, 1.0, 0.28, f"{num} / {total}", size=9.5, bold=True,
             color=RGBColor(0xA9, 0xC4, 0xD4) if dark else MUTED, align=PP_ALIGN.RIGHT)


# ==============================================================================
# SLIDE 1 — TITLE & HOOK (0:00–0:08)
# ==============================================================================
s1 = prs.slides.add_slide(BLANK)
set_bg(s1, NAVY)

# Decorative subtle right-side architectural blocks
add_rect(s1, 9.55, 0, 3.783, 7.5, NAVY_DARK)
add_rect(s1, 9.55, 1.25, 0.09, 5.0, TEAL)
# Abstract stylized civic pulse / skyline motif
bars = [
    (10.35, 4.3, 0.42, 1.55, RGBColor(0x16, 0x4E, 0x70)),
    (10.92, 3.5, 0.46, 2.35, RGBColor(0x16, 0x4E, 0x70)),
    (11.52, 2.65, 0.50, 3.20, TEAL),
    (12.16, 3.85, 0.42, 2.00, RGBColor(0x16, 0x4E, 0x70)),
]
for bx, by, bw, bh, bc in bars:
    add_rect(s1, bx, by, bw, bh, bc, rounded=True, radius=0.08)
# Highlight beacon dot
add_oval(s1, 11.67, 2.15, 0.22, 0.22, AMBER)
# Base line
add_rect(s1, 10.15, 5.95, 2.65, 0.06, WHITE)

# Top pill
add_rect(s1, 0.85, 1.38, 3.25, 0.38, RGBColor(0x14, 0x4F, 0x73), rounded=True, radius=0.45)
add_text(s1, 0.85, 1.38, 3.25, 0.38, "1-MINUTE PITCH  ·  0:00 – 0:08", size=10.5, bold=True,
         color=RGBColor(0xB8, 0xF0, 0xE7), align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)

# Brand title
add_text(s1, 0.85, 2.12, 8.2, 1.25, "CityEase", size=68, bold=True, color=WHITE)
add_text(s1, 0.85, 3.45, 7.8, 0.9, "One Platform. Three Ends.\nFaster, Safer Cities.", size=28,
         bold=False, color=RGBColor(0xD8, 0xEA, 0xF3), line_spacing=1.22)

# Accent rule
add_rect(s1, 0.85, 4.92, 1.6, 0.07, TEAL)

# One-line hook
add_text(s1, 0.85, 5.22, 7.9, 0.85,
         "Replacing scattered complaint portals and late alerts with one installable\ncitizen PWA, an AI-assisted government console, and a department REST API.",
         size=15, color=RGBColor(0xB6, 0xCF, 0xDE), line_spacing=1.35)

add_text(s1, 0.85, 6.95, 6.0, 0.3, "Jammu City Live Pilot  ·  Zero Paid API Keys", size=11,
         color=RGBColor(0x94, 0xB8, 0xCC))
add_page_num(s1, 1, dark=True)

add_notes(s1, "[0:00–0:08 | 8 sec]\n\"Citizens report problems across scattered channels, rarely see progress, and get local warnings too late. CityEase fixes that with one real-time platform built around three connected ends.\"")


# ==============================================================================
# SLIDE 2 — 3-END ARCHITECTURE (0:08–0:18)
# ==============================================================================
s2 = prs.slides.add_slide(BLANK)
add_slide_chrome(
    s2,
    "01  /  Architecture",
    "0:08 – 0:18",
    "One Platform, Three Connected Ends",
    "Every interaction flows seamlessly from citizen report → government action → department systems."
)

ends = [
    ("01", "Citizen PWA", "/", TERRACOTTA,
     ["Installable mobile web app",
      "Report issues in under 30 sec",
      "Offline queue + auto-retry",
      "Unified alerts & global search"]),
    ("02", "Gov Dashboard", "/admin", NAVY,
     ["KPIs, trends & hotspot map",
      "Reply, assign & email forward",
      "Green Corridor route dispatch",
      "AI Priority Recommendations"]),
    ("03", "Integration API", "/api/v1/gov", TEAL,
     ["9 scoped REST endpoints",
      "Department-hashed API keys",
      "HMAC-signed webhooks (3 retries)",
      "Live OpenAPI docs at /api/docs"]),
]

card_w = 3.55
gap = 0.59
start_x = 0.75
for idx, (num, heading, route, accent, bullets) in enumerate(ends):
    cx = start_x + idx * (card_w + gap)
    cy = 2.25
    ch = 3.85
    add_rect(s2, cx, cy, card_w, ch, WHITE, BORDER, 1.2, rounded=True, radius=0.04)
    add_rect(s2, cx, cy, card_w, 0.14, accent)
    # Number badge
    add_rect(s2, cx + 0.3, cy + 0.38, 0.56, 0.42, accent, rounded=True, radius=0.2)
    add_text(s2, cx + 0.3, cy + 0.38, 0.56, 0.42, num, size=14, bold=True, color=WHITE,
             align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
    # Route chip
    add_rect(s2, cx + card_w - 1.45, cy + 0.42, 1.15, 0.34, SLATE_LIGHT, rounded=True, radius=0.3)
    add_text(s2, cx + card_w - 1.45, cy + 0.42, 1.15, 0.34, route, size=10, bold=True, color=NAVY,
             align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
    # Heading
    add_text(s2, cx + 0.3, cy + 1.02, card_w - 0.6, 0.48, heading, size=22, bold=True, color=INK)
    add_rect(s2, cx + 0.3, cy + 1.56, card_w - 0.6, 0.02, BORDER)
    # Bullets
    by = cy + 1.80
    for b in bullets:
        add_oval(s2, cx + 0.32, by + 0.11, 0.1, 0.1, accent)
        add_text(s2, cx + 0.54, by, card_w - 0.84, 0.38, b, size=13.5, color=INK)
        by += 0.46

    # Connecting arrows between cards
    if idx < 2:
        ax = cx + card_w + 0.13
        arr = s2.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(ax), Inches(cy + 1.75), Inches(0.34), Inches(0.32))
        arr.fill.solid()
        arr.fill.fore_color.rgb = TEAL
        arr.line.fill.background()

# Bottom real-time bar
add_rect(s2, 0.75, 6.28, 11.83, 0.48, SLATE_LIGHT, rounded=True, radius=0.18)
add_text(s2, 0.75, 6.28, 11.83, 0.48,
         "Powered by  React + Vite PWA   ·   Node / Express 5   ·   MongoDB (2dsphere GeoJSON)   ·   Socket.IO + Web Push",
         size=12, bold=True, color=NAVY, align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)

add_page_num(s2, 2)
add_notes(s2, "[0:08–0:18 | 10 sec]\n\"First, an installable Citizen PWA for 30-second reporting even offline. Second, an E-Governance Dashboard with maps, replies, and AI priorities. Third, a department-scoped REST API that plugs straight into existing government systems.\"")


# ==============================================================================
# SLIDE 3 — CORE SUB-APPS (0:18–0:30)
# ==============================================================================
s3 = prs.slides.add_slide(BLANK)
add_slide_chrome(
    s3,
    "02  /  Citizen Sub-Apps",
    "0:18 – 0:30",
    "Five Sub-Apps in One Simple Interface",
    "Smart polygon routing sends every report straight to the right ward, police station, or Vigilance."
)

tiles = [
    ("01 / GRIEVANCE", "Civic Issues",
     "Roads, lights, water & drains with up to 3 compressed photos, map pin, 2-way chat & 1–5 rating.",
     TERRACOTTA, WHITE, RGBColor(0xF6, 0xDF, 0xD6)),
    ("02 / CLEANSPOT", "Garbage Hot-Spots",
     "Photo + auto GPS routed to the right ward. 30 m duplicate check offers 'Me too'; needs after-photo to close.",
     SAGE, WHITE, RGBColor(0xDB, 0xEA, 0xE3)),
    ("03 / SAFEREPORT", "Crime & Bribery",
     "One-tap camera & Call 112. Crime routes to police polygon; Bribery goes ONLY to Vigilance (anonymous).",
     NAVY_CARD, WHITE, RGBColor(0xD4, 0xDC, 0xED)),
    ("04 / ALERTS", "Power & Weather",
     "One inbox for planned power shutdowns, Open-Meteo weather advisories & live report status updates.",
     SAND, INK, RGBColor(0x4E, 0x4A, 0x42)),
    ("05 / CORRIDOR", "Ambulance Alerts",
     "Full-screen give-way warning with sound & vibration only for citizens ahead on the ambulance route.",
     RED, WHITE, RGBColor(0xFC, 0xDE, 0xDF)),
    ("SECURITY BUILT-IN", "Privacy & RBAC",
     "Server-enforced roles, EXIF metadata stripped, expiring signed media links & audit-logged bribery access.",
     WHITE, NAVY, MUTED),
]

tw = 3.74
th = 2.08
gx = 0.30
gy = 0.30
sx = 0.75
sy = 2.15

for i, (tag, name, desc, bgc, tc, subc) in enumerate(tiles):
    col = i % 3
    row = i // 3
    tx = sx + col * (tw + gx)
    ty = sy + row * (th + gy)
    border_c = BORDER if bgc == WHITE else None
    add_rect(s3, tx, ty, tw, th, bgc, border_c, 1.2 if border_c else 0, rounded=True, radius=0.07)
    add_text(s3, tx + 0.30, ty + 0.26, tw - 0.6, 0.28, tag, size=10.5, bold=True, color=subc)
    add_text(s3, tx + 0.30, ty + 0.58, tw - 0.6, 0.42, name, size=21, bold=True, color=tc)
    add_text(s3, tx + 0.30, ty + 1.08, tw - 0.6, 0.85, desc, size=12.5, color=subc, line_spacing=1.28)

add_page_num(s3, 3)
add_notes(s3, "[0:18–0:30 | 12 sec]\n\"Inside the citizen app: Grievance reporting with 2-way tracking, CleanSpot with duplicate detection and after-photo proof, SafeReport with one-tap camera where bribery goes strictly to Vigilance anonymously, unified Power and Weather alerts, and Green Corridor ambulance alerts — all secured by server-side RBAC.\"")


# ==============================================================================
# SLIDE 4 — GREEN CORRIDOR DEEP DIVE (0:30–0:42)
# ==============================================================================
s4 = prs.slides.add_slide(BLANK)
add_slide_chrome(
    s4,
    "03  /  Hero Innovation",
    "0:30 – 0:42",
    "Ambulance Green Corridor: Smart 2-Minute Alerts",
    "We alert only citizens ahead on the ambulance path — zero citywide spam, maximum road clearance."
)

# Visual Route Canvas
add_rect(s4, 0.75, 2.08, 11.83, 2.65, WHITE, BORDER, 1.2, rounded=True, radius=0.04)

# Route line
add_rect(s4, 1.55, 3.34, 10.15, 0.14, RGBColor(0xCB, 0xD5, 0xE1), rounded=True, radius=0.5)
# Active teal look-ahead zone buffer (100 m each side)
add_rect(s4, 4.15, 2.86, 5.15, 1.10, TEAL_SOFT, TEAL, 2, rounded=True, radius=0.35)
add_text(s4, 4.65, 2.52, 4.2, 0.30, "ALERT ZONE:  max(500 m, speed × 120 s)  ± 100 m",
         size=10.5, bold=True, color=TEAL, align=PP_ALIGN.CENTER)

# Origin (Behind user - NOT alerted)
add_oval(s4, 2.15, 3.16, 0.50, 0.50, RGBColor(0x94, 0xA3, 0xB8), WHITE, 2.5)
add_text(s4, 1.35, 3.80, 2.1, 0.52, "User Behind\nNOT alerted", size=11, bold=True, color=MUTED, align=PP_ALIGN.CENTER)

# Ambulance marker
add_oval(s4, 3.85, 3.04, 0.74, 0.74, RED, WHITE, 3.5)
add_text(s4, 3.85, 3.04, 0.74, 0.74, "+", size=26, bold=True, color=WHITE,
         align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
add_text(s4, 3.25, 3.90, 1.95, 0.52, "Ambulance\n10 s GPS Ping", size=11, bold=True, color=RED, align=PP_ALIGN.CENTER)

# Ahead users (ALERTED)
for ux, label in [(5.75, "ETA ~45 s"), (7.55, "ETA ~95 s")]:
    add_oval(s4, ux, 3.16, 0.50, 0.50, RED, WHITE, 2.5)
    add_text(s4, ux - 0.55, 3.78, 1.6, 0.45, f"ALERTED\n{label}", size=10.5, bold=True, color=RED, align=PP_ALIGN.CENTER)

# Far user (NOT alerted)
add_oval(s4, 10.25, 2.38, 0.44, 0.44, RGBColor(0x94, 0xA3, 0xB8), WHITE, 2)
add_text(s4, 9.55, 2.86, 1.85, 0.45, "Far Away\nNOT alerted", size=10.5, bold=True, color=MUTED, align=PP_ALIGN.CENTER)

# Destination hospital
add_oval(s4, 11.15, 3.12, 0.58, 0.58, NAVY, WHITE, 2.5)
add_text(s4, 11.15, 3.12, 0.58, 0.58, "H", size=18, bold=True, color=WHITE,
         align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
add_text(s4, 10.62, 3.82, 1.65, 0.48, "Trauma Center\nAuto-end ≤ 100 m", size=10.5, bold=True, color=NAVY, align=PP_ALIGN.CENTER)

# 3 Feature Metric Cards below
kpis = [
    ("10 s", "Live Tracking Cycle", "Socket.IO with long-polling fallback & Web Push; Wake Lock keeps driver screen on.", NAVY),
    ("1×", "Per User, Zero Spam", "Each citizen inside the moving polygon is alerted once per corridor via MongoDB $geoWithin.", TEAL),
    ("Live", "Map Picker & Simulator", "Search & drag Origin/Dest pins, watch the moving zone live, or simulate past citizens.", TERRACOTTA),
]
kw = 3.74
for idx, (big, lbl, txt, c) in enumerate(kpis):
    kx = 0.75 + idx * (kw + 0.305)
    add_rect(s4, kx, 5.05, kw, 1.62, WHITE, BORDER, 1.2, rounded=True, radius=0.06)
    add_rect(s4, kx, 5.05, 0.12, 1.62, c)
    add_text(s4, kx + 0.32, 5.24, 1.2, 0.56, big, size=30, bold=True, color=c)
    add_text(s4, kx + 1.48, 5.38, kw - 1.7, 0.36, lbl, size=14, bold=True, color=INK)
    add_text(s4, kx + 0.32, 5.88, kw - 0.56, 0.65, txt, size=12, color=MUTED, line_spacing=1.28)

add_page_num(s4, 4)
add_notes(s4, "[0:30–0:42 | 12 sec]\n\"Our standout feature is the Ambulance Green Corridor. Every 10 seconds we project a moving 2-minute look-ahead zone along the route. Citizens ahead get one urgent give-way alert — users behind or far away are never spammed. It auto-ends on arrival and includes a live dashboard simulator.\"")


# ==============================================================================
# SLIDE 5 — JAMMU HOTSPOTS & AI PRIORITIES (0:42–0:52)
# ==============================================================================
s5 = prs.slides.add_slide(BLANK)
add_slide_chrome(
    s5,
    "04  /  Intelligence",
    "0:42 – 0:52",
    "Jammu Hotspot Map & AI Priority Engine",
    "Raw citizen complaints turn into instant spatial clarity and ranked action recommendations."
)

# Left Panel — Geographic Hotspot Bubble Map Mockup
add_rect(s5, 0.75, 2.08, 5.72, 4.62, WHITE, BORDER, 1.2, rounded=True, radius=0.04)
add_text(s5, 1.05, 2.28, 4.8, 0.32, "GEOGRAPHIC HOTSPOT MAP  (JAMMU)", size=11, bold=True, color=NAVY)
# Soft map backdrop box
add_rect(s5, 1.05, 2.70, 5.12, 3.35, RGBColor(0xF1, 0xF3, 0xF5), BORDER, 1, rounded=True, radius=0.04)

# Summary pill inside map
add_rect(s5, 1.25, 2.88, 2.35, 0.44, WHITE, BORDER, 1, rounded=True, radius=0.3)
add_text(s5, 1.38, 2.88, 1.05, 0.44, "83 Active", size=11, bold=True, color=RED, valign=MSO_ANCHOR.MIDDLE)
add_text(s5, 2.40, 2.88, 1.12, 0.44, "240 Reports", size=11, bold=True, color=TERRACOTTA, valign=MSO_ANCHOR.MIDDLE)

# Simulated roads
add_rect(s5, 1.05, 4.25, 5.12, 0.04, RGBColor(0xDD, 0xE2, 0xE7))
add_rect(s5, 3.45, 2.70, 0.04, 3.35, RGBColor(0xDD, 0xE2, 0xE7))
add_rect(s5, 2.05, 2.70, 0.03, 3.35, RGBColor(0xE4, 0xE8, 0xEC))

# Scaled white-ringed hotspot circles (true meter radius concept)
dots = [
    (2.45, 3.85, 0.92, RED),
    (3.75, 4.45, 0.78, RED),
    (4.65, 3.55, 0.62, RGBColor(0xEF, 0x44, 0x44)),
    (2.05, 4.95, 0.48, RGBColor(0xF9, 0x73, 0x16)),
    (4.95, 4.98, 0.36, AMBER),
    (3.15, 3.38, 0.34, RGBColor(0xF9, 0x73, 0x16)),
]
for dx, dy, ds, dc in dots:
    add_oval(s5, dx, dy, ds, ds, dc, WHITE, 2.5)

add_text(s5, 1.05, 6.18, 5.12, 0.34,
         "Meter-based circles zoom naturally with map · Hover for category breakdown",
         size=11.5, color=MUTED, align=PP_ALIGN.CENTER)

# Right Panel — AI Priority Recommendations
add_rect(s5, 6.82, 2.08, 5.76, 4.62, WHITE, BORDER, 1.2, rounded=True, radius=0.04)
add_text(s5, 7.12, 2.28, 3.8, 0.32, "AI PRIORITY RECOMMENDATIONS", size=11, bold=True, color=NAVY)
add_rect(s5, 10.92, 2.24, 1.36, 0.32, TEAL_SOFT, TEAL, 0.8, rounded=True, radius=0.4)
add_text(s5, 10.92, 2.24, 1.36, 0.32, "LIVE SCORING", size=9.5, bold=True, color=TEAL,
         align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)

recs = [
    ("CRITICAL · 94", RED, RED_SOFT, "Clear 11 overdue civic tickets", "Past 24 h acknowledgement SLA"),
    ("HIGH · 91", AMBER, AMBER_SOFT, "Deploy squad to Jewel Chowk", "18 active complaints clustered here"),
    ("CRITICAL · 88", RED, RED_SOFT, "Acknowledge overdue crime report", "Breached 10-minute police SLA"),
    ("MEDIUM · 76", NAVY, SLATE_LIGHT, "Rebalance Ward 2 workload", "36 open tickets assigned to East Ward"),
]
ry = 2.74
for badge, bc, bsoft, rtitle, rsub in recs:
    add_rect(s5, 7.12, ry, 5.16, 0.82, BG, BORDER, 0.8, rounded=True, radius=0.08)
    add_rect(s5, 7.12, ry, 0.09, 0.82, bc)
    add_rect(s5, 7.35, ry + 0.14, 1.38, 0.27, bsoft, rounded=True, radius=0.3)
    add_text(s5, 7.35, ry + 0.14, 1.38, 0.27, badge, size=9.2, bold=True, color=bc,
             align=PP_ALIGN.CENTER, valign=MSO_ANCHOR.MIDDLE)
    add_text(s5, 7.35, ry + 0.45, 4.75, 0.28, rtitle, size=13, bold=True, color=INK)
    add_text(s5, 8.88, ry + 0.15, 3.2, 0.26, rsub, size=10.5, color=MUTED, align=PP_ALIGN.RIGHT)
    ry += 0.96

add_page_num(s5, 5)
add_notes(s5, "[0:42–0:52 | 10 sec]\n\"On the admin side, hotspots scale geographically in real meters and turn brighter red with every complaint. Our AI Priority Engine compiles live SLAs, clusters, and surges into a ranked daily action list — with zero paid API keys required.\"")


# ==============================================================================
# SLIDE 6 — PROOF & CLOSE (0:52–1:00)
# ==============================================================================
s6 = prs.slides.add_slide(BLANK)
set_bg(s6, NAVY)
add_rect(s6, 0, 0, 13.333, 0.10, TEAL)

add_text(s6, 0.85, 0.78, 6.0, 0.32, "05  /  READY TO DEPLOY", size=11, bold=True, color=RGBColor(0x88, 0xE2, 0xD5))
add_text(s6, 0.85, 1.18, 11.6, 0.82, "Built, Tested & Running Live Today", size=40, bold=True, color=WHITE)
add_text(s6, 0.85, 2.02, 9.5, 0.42, "No mock slides — real MongoDB geospatial backend, live PWA, and Docker Compose setup.",
         size=16, color=RGBColor(0xC2, 0xDA, 0xE8))

stats = [
    ("0", "Paid API Keys", "OpenStreetMap, OSRM,\nOpen-Meteo & Local AI"),
    ("240", "Jammu Reports Seeded", "4 departments, 8 RBAC roles\n& live corridor simulator"),
    ("9", "Gov REST Endpoints", "Scoped keys, HMAC webhooks\n& Swagger UI at /api/docs"),
    ("13/13", "Tests Passing", "Auth, RBAC, anonymity,\nrouting & corridor math"),
]
sw = 2.72
sgap = 0.25
for idx, (num, title, desc) in enumerate(stats):
    sx = 0.85 + idx * (sw + sgap)
    add_rect(s6, sx, 2.95, sw, 2.25, NAVY_DARK, RGBColor(0x1E, 0x5B, 0x7E), 1.2, rounded=True, radius=0.06)
    add_rect(s6, sx, 2.95, sw, 0.08, TEAL if idx % 2 == 0 else AMBER)
    add_text(s6, sx + 0.26, 3.28, sw - 0.52, 0.72, num, size=42, bold=True, color=WHITE)
    add_text(s6, sx + 0.26, 4.02, sw - 0.52, 0.34, title, size=14.5, bold=True, color=RGBColor(0x9E, 0xE8, 0xDC))
    add_text(s6, sx + 0.26, 4.42, sw - 0.52, 0.62, desc, size=11.5, color=RGBColor(0xB8, 0xD0, 0xDE), line_spacing=1.3)

# Closing CTA bar
add_rect(s6, 0.85, 5.75, 11.63, 0.82, RGBColor(0x12, 0x4A, 0x6B), rounded=True, radius=0.14)
add_text(s6, 1.20, 5.75, 7.6, 0.82, "Thank you  ·  Questions & Live Demo", size=20, bold=True,
         color=WHITE, valign=MSO_ANCHOR.MIDDLE)
add_text(s6, 8.20, 5.75, 3.95, 0.82, "Citizen: /   ·   Admin: /admin   ·   API: /api/docs",
         size=12, bold=True, color=RGBColor(0x9E, 0xE8, 0xDC), align=PP_ALIGN.RIGHT, valign=MSO_ANCHOR.MIDDLE)

add_page_num(s6, 6, dark=True)
add_notes(s6, "[0:52–1:00 | 8 sec]\n\"Zero paid keys, 240 live Jammu reports, 9 scoped API endpoints, and 13/13 automated tests passing. CityEase is running live today — thank you, happy to show a quick demo!\"")


from pathlib import Path
out_path = str(Path(__file__).resolve().parent.parent / "docs" / "CityEase-1Min-Pitch.pptx")
prs.save(out_path)
print("Saved PPTX:", out_path)
print("Slides:", len(prs.slides))
