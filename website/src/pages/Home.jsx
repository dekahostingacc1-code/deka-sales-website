import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Wind, Flame, Fan, Zap, Hammer, Wrench, ArrowRight, Phone, Mail } from 'lucide-react';

const useReveal = () => {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { el.classList.add('active'); obs.unobserve(el); } },
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return ref;
};

const services = [
  { icon: Wind,   label: 'Air Conditioning',      desc: 'Supply, installation, repair, and maintenance of all types of airconditioning systems.'  },
  { icon: Flame,  label: 'Fire Protection',        desc: 'Sprinkler systems, fire hose cabinets, jockey pumps, and full fire safety installations.' },
  { icon: Fan,    label: 'Ventilation',            desc: 'Kitchen exhaust, fresh air systems, toilet exhausts, and building ventilation solutions.' },
  { icon: Zap,    label: 'Electrical Works',       desc: 'Panel boards, circuit breakers, outdoor LED lighting, and complete electrical setups.'    },
  { icon: Hammer, label: 'Civil Works',            desc: 'Formworks, precast installation, cementitious decks, and general concreting works.'      },
  { icon: Wrench, label: 'Stainless Fabrication',  desc: 'Custom stainless steel design, fabrication, supply, installation, and maintenance.'      },
];

const stats = [
  { value: '30+',  label: 'Years of Experience'  },
  { value: '100+', label: 'Projects Completed'   },
  { value: '4',    label: 'Offices Nationwide'   },
  { value: '6',    label: 'Services Offered'     },
];

const ServiceCard = ({ icon: Icon, label, desc, idx }) => {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { el.classList.add('active'); obs.unobserve(el); } },
      { threshold: 0.1 }
    );
    setTimeout(() => obs.observe(el), idx * 80);
    return () => obs.disconnect();
  }, [idx]);

  return (
    <div ref={ref} className="reveal card p-8 flex flex-col gap-4">
      <div className="w-14 h-14 bg-navy rounded-sm flex items-center justify-center flex-shrink-0">
        <Icon size={26} className="text-orange" />
      </div>
      <div>
        <h3 className="font-display font-bold text-navy text-2xl mb-2">{label}</h3>
        <p className="text-gray-600 text-base leading-relaxed">{desc}</p>
      </div>
      <Link to="/products"
        className="inline-flex items-center gap-2 text-orange font-body font-bold text-base
                   hover:gap-3 transition-all duration-200 mt-auto">
        Learn More <ArrowRight size={16} />
      </Link>
    </div>
  );
};

const Home = () => {
  const statsRef   = useReveal();
  const servRef    = useReveal();
  const missionRef = useReveal();

  return (
    <main className="pt-20">

      {/* ── HERO ── */}
      <section className="relative min-h-[85vh] flex items-center overflow-hidden">
        <img src="/images/home.jpeg" alt="Deka Sales"
          className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 hero-overlay" />

        <div className="relative max-w-6xl mx-auto px-6 py-20">
          <div className="max-w-2xl">
            <p className="section-label text-orange mb-4 animate-fade-up">
              Warlen Industrial Sales Corporation
            </p>
            <h1 className="font-display font-bold text-white text-5xl sm:text-6xl lg:text-7xl
                           leading-tight mb-6 animate-fade-up"
              style={{ animationDelay: '100ms' }}>
              Building the Philippines Since the 1990s
            </h1>
            <p className="text-white/80 text-lg leading-relaxed mb-10 animate-fade-up"
              style={{ animationDelay: '200ms' }}>
              We provide reliable mechanical, electrical, plumbing, fire protection, and civil works services across the Philippines.
            </p>
            <div className="flex flex-wrap gap-4 animate-fade-up" style={{ animationDelay: '300ms' }}>
              <Link to="/products" className="btn-primary flex items-center gap-2">
                Our Services <ArrowRight size={18} />
              </Link>
              <Link to="/contact" className="btn-secondary flex items-center gap-2">
                Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── STATS ── */}
      <section className="bg-navy py-14">
        <div ref={statsRef} className="reveal max-w-6xl mx-auto px-6
                                        grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((s, i) => (
            <div key={i} className="text-center">
              <p className="font-display font-bold text-orange text-5xl sm:text-6xl leading-none">
                {s.value}
              </p>
              <p className="text-white/70 text-base font-body mt-2">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── SERVICES ── */}
      <section className="py-24 bg-gray-50">
        <div className="max-w-6xl mx-auto px-6">
          <div ref={servRef} className="reveal mb-14">
            <p className="section-label mb-3">What We Offer</p>
            <h2 className="section-title text-5xl sm:text-6xl">
              Our Services
            </h2>
            <span className="accent-bar mt-4" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {services.map((s, i) => (
              <ServiceCard key={s.label} {...s} idx={i} />
            ))}
          </div>
          <div className="text-center mt-12">
            <Link to="/products" className="btn-navy inline-flex items-center gap-2">
              View All Products &amp; Services <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {/* ── MISSION ── */}
      <section ref={missionRef} className="reveal bg-white py-24 border-t border-gray-100">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div>
            <p className="section-label mb-3">Why Choose Us</p>
            <h2 className="section-title text-5xl sm:text-6xl mb-6">Our Mission</h2>
            <span className="accent-bar mb-8" />
            <p className="text-gray-700 text-xl leading-relaxed mb-8">
              To provide <strong>excellent service</strong> all the time by promoting excellent standards in all aspects of operations.
            </p>
            <ul className="space-y-5">
              {[
                'Quality workmanship on every project',
                'On-time delivery you can count on',
                'Safe practices, zero compromises',
                'Client satisfaction is our top priority',
              ].map(item => (
                <li key={item} className="flex items-center gap-4 text-gray-700 text-base">
                  <span className="w-3 h-3 bg-orange rounded-full flex-shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
            <Link to="/about" className="btn-primary inline-flex items-center gap-2 mt-10">
              About Us <ArrowRight size={18} />
            </Link>
          </div>
          <div className="relative">
            <img src="/images/civil-works.jpg" alt="Our work"
              className="w-full aspect-[4/3] object-cover rounded-sm shadow-lg" />
            <div className="absolute -bottom-6 -left-6 w-36 h-36 bg-orange rounded-sm
                            flex flex-col items-center justify-center text-white shadow-lg">
              <span className="font-display font-bold text-4xl leading-none">30+</span>
              <span className="text-sm font-body text-center leading-tight mt-1 px-2">Years of Service</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── PROJECTS TEASER ── */}
      <section className="bg-gray-50 py-24 border-t border-gray-100">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-14">
            <p className="section-label mb-3">Our Work</p>
            <h2 className="section-title text-5xl sm:text-6xl">Featured Projects</h2>
            <span className="accent-bar mx-auto mt-4" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { img: '/images/laguna.jpg',         title: 'Wilcon Depot — Pila, Laguna',  desc: 'Civil Works, Ground Breaking and Inauguration'  },
              { img: '/images/mayamot-wilcon.jpg',  title: 'Wilcon Depot Mayamot',         desc: 'Air Conditioning and Civil Works'               },
              { img: '/images/civil-works.jpg',     title: 'Cadiz City Public Market',     desc: 'MEP, Fire Protection and Fabrication'           },
            ].map((p, i) => (
              <div key={i} className="card overflow-hidden group">
                <div className="aspect-[4/3] overflow-hidden">
                  <img src={p.img} alt={p.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
                <div className="p-6">
                  <h3 className="font-display font-bold text-navy text-xl mb-2">{p.title}</h3>
                  <p className="text-gray-600 text-base">{p.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="text-center mt-10">
            <Link to="/projects" className="btn-navy inline-flex items-center gap-2">
              See All Projects <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {/* ── CONTACT BAND ── */}
      <section className="bg-navy py-20">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-8">
          <div>
            <h2 className="font-display font-bold text-white text-4xl sm:text-5xl leading-tight mb-3">
              Ready to start your project?
            </h2>
            <p className="text-white/70 text-lg">Our team is ready to help you.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-4 flex-shrink-0">
            <Link to="/contact" className="btn-primary flex items-center gap-2 justify-center">
              Get In Touch <ArrowRight size={18} />
            </Link>
            <a href="tel:09199910946"
              className="btn-secondary flex items-center gap-2 justify-center">
              <Phone size={18} /> Call Us
            </a>
          </div>
        </div>
      </section>

    </main>
  );
};

export default Home;
