import React, { useRef, useEffect } from 'react';
import { MapPin, Phone, Mail, Facebook, ChevronRight } from 'lucide-react';

const useReveal = () => {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('active'); obs.unobserve(el); } }, { threshold: 0.08 });
    obs.observe(el); return () => obs.disconnect();
  }, []);
  return ref;
};

const categories = [
  { id: 'aircon', num: '01', title: 'Air Conditioning',
    desc: 'We supply, install, repair, and maintain all types of airconditioning systems for commercial and industrial use.',
    products: ['Window Type', 'Ceiling Mounted', 'Wall Mounted', 'Floor Mounted', 'VRF System', 'Chiller Air Conditioning'],
    image: '/images/aircon.jpg' },
  { id: 'fabrication', num: '02', title: 'Stainless Fabrication',
    desc: 'Custom stainless steel fabrication for food service, healthcare, and commercial kitchens.',
    products: ['Preparation Table', 'Working Table', 'Stainless Cabinet', 'Exhaust Hood', 'Food Trolley'],
    image: '/images/exhausthood.jpg' },
  { id: 'fire', num: '03', title: 'Fire Protection',
    desc: 'Complete fire safety solutions including sprinkler systems, cabinets, and pumps for all building types.',
    products: ['Fire Sprinkler System', 'Fire Hose Cabinet', 'Jockey Pump', 'Sprinkler Head'],
    image: '/images/fireprotection.jpg' },
  { id: 'ventilation', num: '04', title: 'Ventilation',
    desc: 'Kitchen exhaust, fresh air systems, and full building ventilation design and installation.',
    products: ['Aircon Duct', 'Kitchen Exhaust Duct', 'Kitchen Fresh Air Duct', 'Building Ventilation'],
    image: '/images/ductt.jpg' },
  { id: 'kitchen', num: '05', title: 'Kitchen Equipment',
    desc: 'Commercial kitchen equipment supply for restaurants, hotels, and food service businesses.',
    products: ['Ovens', 'Griddles', 'Toasters', 'Mixers', 'Slicers', 'Steamers'],
    image: '/images/Ovens.jpg' },
  { id: 'refrigeration', num: '06', title: 'Refrigeration',
    desc: 'Display chillers, freezers, and food warmers for retail and food service establishments.',
    products: ['Display Chillers (1–4 Door)', 'Food Warmers', 'Glass Door Merchandiser', 'Counter Top Ref', 'Showcase Freezer'],
    image: '/images/fourdoor.jpg' },
];

const offices = [
  { city: 'Bacolod',  address: 'Warlen Building, Greenplains Alijis National Road, Bacolod City 6100, Negros Occidental', phone: '0919-991-0946' },
  { city: 'Iloilo',   address: 'Corner El 98 St. & Aquino Drive, Taft North Mandurriao, Iloilo City',                     phone: '0998-553-2788' },
  { city: 'Palawan',  address: 'Door A, Plaza Feliz, National Highway, San Pedro, Puerto Princessa, Palawan',              phone: '0920-739-2275' },
  { city: 'Makati',   address: 'Warlen Building, Greenplains Alijis National Road, Bacolod City 6100',                    phone: '0917-3100-745' },
];

const CategoryRow = ({ cat, idx }) => {
  const ref  = useReveal();
  const even = idx % 2 === 0;
  return (
    <div ref={ref} className="reveal py-16 border-b border-gray-100 last:border-0">
      <div className={`max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center
        ${even ? '' : 'lg:[&>*:first-child]:order-2'}`}>

        {/* Text side */}
        <div>
          <div className="flex items-center gap-3 mb-4">
            <span className="font-display font-bold text-orange text-4xl leading-none">{cat.num}</span>
            <div className="w-px h-8 bg-gray-200" />
            <p className="section-label">{cat.title}</p>
          </div>
          <h2 className="section-title text-4xl sm:text-5xl mb-4">{cat.title}</h2>
          <span className="accent-bar mb-6" />
          <p className="text-gray-600 text-lg leading-relaxed mb-8">{cat.desc}</p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {cat.products.map(p => (
              <li key={p} className="flex items-center gap-3 text-gray-700 text-base">
                <ChevronRight size={16} className="text-orange flex-shrink-0" />
                {p}
              </li>
            ))}
          </ul>
        </div>

        {/* Single image */}
        <div className="overflow-hidden rounded-sm shadow-md">
          <img src={cat.image} alt={cat.title}
            className="w-full aspect-[4/3] object-cover hover:scale-105 transition-transform duration-500" />
        </div>

      </div>
    </div>
  );
};

const Products = () => (
  <main className="pt-20">

    {/* Hero */}
    <section className="bg-navy py-24">
      <div className="max-w-6xl mx-auto px-6">
        <p className="section-label text-orange mb-4">What We Offer</p>
        <h1 className="font-display font-bold text-white text-5xl sm:text-6xl lg:text-7xl leading-tight mb-6">
          Products &amp; Services
        </h1>
        <p className="text-white/70 text-xl max-w-2xl leading-relaxed">
          We do Mechanical, Electrical, Plumbing, and Civil Works — supplying and installing industry-grade products across the Philippines.
        </p>
      </div>
    </section>

    {/* Orange divider */}
    <div className="h-2 bg-orange" />

    {/* Categories */}
    <section className="bg-white">
      {categories.map((cat, i) => <CategoryRow key={cat.id} cat={cat} idx={i} />)}
    </section>

    {/* Offices */}
    <section className="bg-gray-50 py-20 border-t border-gray-100">
      <div className="max-w-6xl mx-auto px-6">
        <p className="section-label mb-3 text-center">Find Us</p>
        <h2 className="section-title text-4xl sm:text-5xl text-center mb-12">Our Offices</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {offices.map(o => (
            <div key={o.city} className="card p-6">
              <div className="w-10 h-10 bg-orange rounded-sm flex items-center justify-center mb-4">
                <MapPin size={18} className="text-white" />
              </div>
              <h3 className="font-display font-bold text-navy text-2xl mb-2">{o.city}</h3>
              <p className="text-gray-600 text-sm leading-relaxed mb-3">{o.address}</p>
              <p className="flex items-center gap-2 text-red font-body font-bold text-base">
                <Phone size={14} />{o.phone}
              </p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-6 mt-10 text-gray-500 text-base">
          <a href="mailto:deka_bcd.sservice@yahoo.com"
            className="flex items-center gap-2 hover:text-orange transition-colors">
            <Mail size={16} /> deka_bcd.sservice@yahoo.com
          </a>
          <a href="https://facebook.com/dekasalesofficialpage" target="_blank" rel="noreferrer"
            className="flex items-center gap-2 hover:text-orange transition-colors">
            <Facebook size={16} /> @dekasalesofficialpage
          </a>
        </div>
      </div>
    </section>
  </main>
);

export default Products;
