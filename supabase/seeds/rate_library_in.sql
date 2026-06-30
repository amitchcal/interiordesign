-- Seed: rate_libraries for India (IN)
-- 70 line items covering all major interior design categories
-- Rates in INR per sqft unless unit specifies otherwise
-- Safe to re-run (upsert on conflict using market_code + item_code)

insert into rate_libraries (
  market_code, item_code, category, sub_category, label, unit,
  tier, region, rate_min, rate_max, rate_typical, notes
) values

-- ── FLOORING ──────────────────────────────────────────────────────────────────
('IN','IN-FLR-001','Flooring','Tiles','Vitrified tiles (standard, 600×600)','sqft',null,null,55,90,70,'Supply + laying, excl. GST'),
('IN','IN-FLR-002','Flooring','Tiles','Vitrified tiles (premium, 800×800+)','sqft',null,null,80,150,110,'Large format; levelling extra'),
('IN','IN-FLR-003','Flooring','Tiles','Ceramic tiles (bathroom/utility)','sqft',null,null,40,75,55,'Including adhesive and grouting'),
('IN','IN-FLR-004','Flooring','Marble','Italian marble (Statuario/Calacatta)','sqft',null,'metro',350,800,550,'High variation by slab quality'),
('IN','IN-FLR-005','Flooring','Marble','Indian marble (Makrana white)','sqft',null,null,180,320,240,'Polish + laying included'),
('IN','IN-FLR-006','Flooring','Marble','Granite flooring','sqft',null,null,120,220,165,'Polished finish'),
('IN','IN-FLR-007','Flooring','Wood','Engineered wood flooring','sqft',null,null,180,350,260,'Click-lock; excl. beading'),
('IN','IN-FLR-008','Flooring','Wood','Solid teak/walnut strip flooring','sqft',null,'metro',400,900,600,'Custom milling; longer lead time'),
('IN','IN-FLR-009','Flooring','Laminate','Laminate flooring (8 mm AC3)','sqft',null,null,75,140,100,'Incl. underlay'),
('IN','IN-FLR-010','Flooring','Vinyl','Luxury vinyl plank (LVP)','sqft',null,null,90,180,130,'Waterproof; good for kitchens'),
('IN','IN-FLR-011','Flooring','Carpet','Wall-to-wall carpet (mid-grade nylon)','sqft',null,null,60,120,85,'Incl. tack strips and padding'),
('IN','IN-FLR-012','Flooring','Epoxy','Epoxy coating (industrial/loft style)','sqft',null,null,80,160,115,'Two-coat system'),

-- ── PAINTING ──────────────────────────────────────────────────────────────────
('IN','IN-PNT-001','Painting','Interior','Interior emulsion (economy)','sqft',null,null,12,18,15,'Two coats; wall area'),
('IN','IN-PNT-002','Painting','Interior','Interior emulsion (premium e.g. Royale)','sqft',null,null,18,28,22,'Smoother finish; better coverage'),
('IN','IN-PNT-003','Painting','Interior','Texture paint (sand/stucco finish)','sqft',null,null,40,80,55,'Excludes base coat'),
('IN','IN-PNT-004','Painting','Interior','Wallpaper installation (non-woven)','sqft',null,null,35,70,50,'Material extra; labour only'),
('IN','IN-PNT-005','Painting','Exterior','Exterior weatherproof paint','sqft',null,null,22,40,30,'Two coats, primer included'),
('IN','IN-PNT-006','Painting','Special','Chalk paint / chalk wash','sqft',null,null,45,90,65,'Artisanal finish; per sqft wall'),
('IN','IN-PNT-007','Painting','Special','Venetian plaster finish','sqft',null,'metro',120,280,190,'Skilled artisan; metro surcharge'),

-- ── FALSE CEILING ─────────────────────────────────────────────────────────────
('IN','IN-CLG-001','False Ceiling','Gypsum','Gypsum board false ceiling (flat)','sqft',null,null,65,110,85,'Incl. MS frame and one coat paint'),
('IN','IN-CLG-002','False Ceiling','Gypsum','Gypsum ceiling with coves/steps','sqft',null,null,90,160,120,'Complex profile; L-shaped coves'),
('IN','IN-CLG-003','False Ceiling','POP','POP false ceiling (flat)','sqft',null,null,55,95,72,'Traditional; needs 2 coats paint'),
('IN','IN-CLG-004','False Ceiling','POP','POP cornice / border','rft',null,null,80,150,110,'Per running foot'),
('IN','IN-CLG-005','False Ceiling','PVC','PVC panel ceiling','sqft',null,null,45,80,60,'Moisture resistant; good for bathrooms'),
('IN','IN-CLG-006','False Ceiling','Wood','Wooden slat ceiling','sqft',null,null,200,450,320,'Teak / pine; premium look'),

-- ── MODULAR KITCHEN ───────────────────────────────────────────────────────────
('IN','IN-KIT-001','Modular Kitchen','Carcass','HDHMR carcass (per linear foot)','rft','budget',null,3500,5000,4200,'18 mm HDHMR; excl. shutters'),
('IN','IN-KIT-002','Modular Kitchen','Carcass','HDHMR carcass (per linear foot)','rft','mid',null,5000,8000,6500,'Marine ply upgrade option'),
('IN','IN-KIT-003','Modular Kitchen','Shutters','Laminate shutters','rft',null,null,800,1500,1100,'Solid colour or wood grain'),
('IN','IN-KIT-004','Modular Kitchen','Shutters','Acrylic / glass shutters','rft',null,null,1500,3000,2200,'High gloss; easy clean'),
('IN','IN-KIT-005','Modular Kitchen','Shutters','PU painted shutters','rft',null,null,2000,4500,3200,'Spray-painted; premium look'),
('IN','IN-KIT-006','Modular Kitchen','Countertop','Granite countertop (20 mm)','rft',null,null,600,1200,900,'Labour + material; edge profile extra'),
('IN','IN-KIT-007','Modular Kitchen','Countertop','Quartz countertop (engineered)','rft',null,null,1200,2800,2000,'Stain resistant; longer warranty'),
('IN','IN-KIT-008','Modular Kitchen','Countertop','SS countertop (304 grade)','rft',null,null,900,1600,1200,'Commercial grade; durable'),
('IN','IN-KIT-009','Modular Kitchen','Accessories','Soft-close drawer mechanism (per drawer)','unit',null,null,400,900,620,'Hettich / Hafele grade'),
('IN','IN-KIT-010','Modular Kitchen','Accessories','Pull-out basket / magic corner','unit',null,null,2500,7000,4500,'Size dependent'),

-- ── WARDROBES & STORAGE ───────────────────────────────────────────────────────
('IN','IN-WRD-001','Wardrobe','Sliding','Sliding wardrobe (HDHMR, laminate shutter)','sqft',null,null,900,1600,1200,'Floor to ceiling; per sqft shutters'),
('IN','IN-WRD-002','Wardrobe','Swing','Swing door wardrobe (laminate)','sqft',null,null,850,1400,1100,'Per sqft shutter area'),
('IN','IN-WRD-003','Wardrobe','Walk-in','Walk-in wardrobe fit-out','sqft','premium',null,1800,4000,2800,'Island + hanging + shelving'),
('IN','IN-WRD-004','Wardrobe','Loft','Loft / overhead storage (laminate)','sqft',null,null,700,1200,950,'Above wardrobe or passage'),
('IN','IN-WRD-005','Storage','TV Unit','TV unit (wall-mounted, per rft)','rft',null,null,2500,5000,3600,'With back panel and wire management'),
('IN','IN-WRD-006','Storage','Bookshelf','Open bookshelf / display unit','rft',null,null,1800,3500,2500,'HDHMR with laminate finish'),

-- ── BATHROOM ──────────────────────────────────────────────────────────────────
('IN','IN-BTH-001','Bathroom','Tiling','Bathroom wall tiling (labour)','sqft',null,null,35,65,48,'Per sqft wall area; adhesive incl.'),
('IN','IN-BTH-002','Bathroom','Tiling','Bathroom floor tiling (labour)','sqft',null,null,40,70,55,'Anti-skid tiles recommended'),
('IN','IN-BTH-003','Bathroom','Sanitary','EWC (wall-hung WC, mid-range)','unit',null,null,8000,25000,15000,'Kohler/Hindware/Jaquar range'),
('IN','IN-BTH-004','Bathroom','Sanitary','Wash basin (counter-top)','unit',null,null,3500,15000,7500,'Excl. counter'),
('IN','IN-BTH-005','Bathroom','Fittings','CP fittings set (basin mixer + shower)','unit',null,null,6000,25000,12000,'Jaquar/Kohler/Grohe mid-range'),
('IN','IN-BTH-006','Bathroom','Glass','Shower enclosure (frameless glass)','unit',null,null,18000,55000,32000,'8 mm toughened; per unit'),
('IN','IN-BTH-007','Bathroom','Vanity','Bathroom vanity (pre-fab, 900 mm)','unit',null,null,12000,35000,22000,'With mirror and storage'),

-- ── LIGHTING ──────────────────────────────────────────────────────────────────
('IN','IN-LGT-001','Lighting','Ambient','LED panel light (600×600, 40W)','unit',null,null,1200,2800,1800,'Ceiling mounted; good CRI'),
('IN','IN-LGT-002','Lighting','Ambient','LED downlight (recessed, 7–12W)','unit',null,null,400,1200,700,'GU10 or COB; incl. fitting'),
('IN','IN-LGT-003','Lighting','Accent','LED strip lighting (per rft)','rft',null,null,150,400,260,'Channel + diffuser + driver incl.'),
('IN','IN-LGT-004','Lighting','Accent','Cove lighting (per rft, complete)','rft',null,null,200,450,320,'Inside false ceiling cove'),
('IN','IN-LGT-005','Lighting','Statement','Decorative pendant / chandelier (mid)','unit',null,null,5000,30000,14000,'Wide range; budget is guideline'),
('IN','IN-LGT-006','Lighting','Outdoor','Outdoor wall lantern / path light','unit',null,null,800,3500,1800,'IP44+ rated'),

-- ── CIVIL / STRUCTURAL ────────────────────────────────────────────────────────
('IN','IN-CVL-001','Civil','Plastering','Internal wall plastering (2-coat)','sqft',null,null,18,35,25,'Sand-cement + finish coat'),
('IN','IN-CVL-002','Civil','Tiling','Demolition of existing tiles','sqft',null,null,10,20,14,'Debris disposal extra'),
('IN','IN-CVL-003','Civil','Waterproofing','Bathroom waterproofing (Dr. Fixit)','sqft',null,null,40,80,58,'3-coat membrane system'),
('IN','IN-CVL-004','Civil','Waterproofing','Terrace waterproofing','sqft',null,null,55,120,80,'Brick bat coba or membrane'),
('IN','IN-CVL-005','Civil','Masonry','Brick wall construction','sqft',null,null,60,100,78,'Per sqft wall face area'),
('IN','IN-CVL-006','Civil','Masonry','Partition wall (AAC block, 100 mm)','sqft',null,null,45,80,60,'Lighter; good for interiors'),

-- ── DOORS & WINDOWS ───────────────────────────────────────────────────────────
('IN','IN-DOR-001','Doors','Main Door','Main door (solid teak, 2100×900)','unit',null,'metro',35000,120000,65000,'Carving / design extra'),
('IN','IN-DOR-002','Doors','Internal','Flush door (HDF, factory-made)','unit',null,null,4500,9000,6500,'Standard 2000×800; excl. frame'),
('IN','IN-DOR-003','Doors','Internal','WPC door (moisture-proof)','unit',null,null,6000,14000,9000,'Good for bathrooms'),
('IN','IN-DOR-004','Doors','Sliding','Aluminium sliding door / window (per sqft)','sqft',null,null,350,700,500,'UPVC slightly higher'),
('IN','IN-DOR-005','Doors','Hardware','Door hardware set (handle + lock + hinges)','unit',null,null,1200,5000,2500,'Dorset / Ebco / Godrej range'),

-- ── SOFT FURNISHINGS ──────────────────────────────────────────────────────────
('IN','IN-SFT-001','Soft Furnishings','Curtains','Curtain (fabric + stitching, per sqft drop)','sqft',null,null,80,250,150,'Excl. rod/track'),
('IN','IN-SFT-002','Soft Furnishings','Blinds','Roller blind (per sqft)','sqft',null,null,120,280,190,'Blackout or sunscreen fabric'),
('IN','IN-SFT-003','Soft Furnishings','Blinds','Wooden / faux-wood Venetian blind','sqft',null,null,180,380,270,'Per sqft window area'),
('IN','IN-SFT-004','Soft Furnishings','Upholstery','Sofa reupholstery (per seat)','unit',null,null,2500,7000,4200,'Foam + fabric; labour incl.'),
('IN','IN-SFT-005','Soft Furnishings','Rugs','Area rug (hand-tufted, per sqft)','sqft',null,null,200,800,420,'Custom sizing; lead 4–6 weeks')

on conflict (market_code, item_code) do update set
  category      = excluded.category,
  sub_category  = excluded.sub_category,
  label         = excluded.label,
  unit          = excluded.unit,
  tier          = excluded.tier,
  region        = excluded.region,
  rate_min      = excluded.rate_min,
  rate_max      = excluded.rate_max,
  rate_typical  = excluded.rate_typical,
  notes         = excluded.notes,
  updated_at    = now();
