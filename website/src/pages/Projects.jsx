import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const useReveal = () => {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('active'); obs.unobserve(el); } }, { threshold: 0.1 });
    obs.observe(el); return () => obs.disconnect();
  }, []);
  return ref;
};

const latest = [
  { img: '/images/wilcon-ilocos.jpg',  title: 'Wilcon Depot — Ilocos',       services: ['Civil Works', 'Security Setup']             },
  { img: '/images/wilcon-ormoc.jpg',   title: 'Wilcon Depot — Ormoc',        services: ['MEP Works', 'Civil Works']                  },
  { img: '/images/mayamot-wilcon.jpg', title: 'Wilcon Depot — Mayamot',      services: ['Air Conditioning', 'Civil Works']           },
  { img: '/images/laguna.jpg',         title: 'Wilcon Depot — Pila, Laguna', services: ['Civil Works', 'Ground Breaking']            },
];

const tabs = [
  { id: 'hospitals',  label: 'Hospitals & Pharmacies', clients: [
    { img: '/images/riverside.jpg',         name: 'Riverside Medical Center'  },
    { img: '/images/cancer-center.png',     name: 'Cancer Center'             },
    { img: '/images/adventist.png',         name: 'Adventist Hospital'        },
    { img: '/images/medical-ilo.png',       name: 'Medical Center Iloilo'     },
    { img: '/images/mercury-dumaguete.JPG', name: 'Mercury Drug Dumaguete'    },
  ]},
  { id: 'malls', label: 'Malls & Supermarkets', clients: [
    { img: '/images/mayamot-wilcon.jpg', name: 'Wilcon Depot Mayamot'  },
    { img: '/images/wilcon-ilocos.jpg',  name: 'Wilcon Depot Ilocos'   },
    { img: '/images/wilcon-ormoc.jpg',   name: 'Wilcon Depot Ormoc'    },
    { img: '/images/laguna.jpg',         name: 'Wilcon Depot Laguna'   },
  ]},
  { id: 'commercial', label: 'Commercial Buildings', clients: [
    { img: '/images/civil-works.jpg', name: 'Cadiz City Public Market' },
  ]},
  { id: 'food', label: 'Food Industry', clients: [
    { img: '/images/home.jpeg', name: 'Iloilo Bread Basket' },
  ]},
];

const Projects = () => {
  const [active, setActive] = useState('hospitals');
  const listRef  = useReveal();
  const clientRef = useReveal();
  const current  = tabs.find(t => t.id === active);

  return (
    <main className="pt-20">

      {/* Hero */}
      <section className="bg-navy py-24">
        <div className="max-w-6xl mx-auto px-6">
          <p className="section-label text-orange mb-4">Our Portfolio</p>
          <h1 className="font-display font-bold text-white text-5xl sm:text-6xl lg:text-7xl leading-tight mb-6">
            Past Projects
          </h1>
          <p className="text-white/70 text-xl max-w-2xl leading-relaxed">
            Browse our portfolio of completed projects across hospitals, malls, commercial buildings, and more throughout the Philippines.
          </p>
        </div>
      </section>
      <div className="h-2 bg-orange" />

      {/* Latest Projects */}
      <section className="py-24 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <p className="section-label mb-3">Most Recent</p>
          <h2 className="section-title text-4xl sm:text-5xl mb-12">Latest Projects</h2>
          <div ref={listRef} className="reveal grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {latest.map((p, i) => (
              <div key={i} className="card overflow-hidden group">
                <div className="aspect-[4/3] overflow-hidden">
                  <img src={p.img} alt={p.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
                <div className="p-5">
                  <h3 className="font-display font-bold text-navy text-xl mb-2">{p.title}</h3>
                  <div className="flex flex-wrap gap-2">
                    {p.services.map(s => (
                      <span key={s} className="bg-gray-100 text-gray-700 text-sm px-3 py-1 rounded-full font-body">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Client Gallery */}
      <section className="bg-gray-50 py-24 border-t border-gray-100">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-12">
            <p className="section-label mb-3">Who We've Worked With</p>
            <h2 className="section-title text-4xl sm:text-5xl">Previous Clients</h2>
            <span className="accent-bar mx-auto mt-4" />
          </div>

          {/* Tab buttons */}
          <div ref={clientRef} className="reveal flex flex-wrap justify-center gap-3 mb-10">
            {tabs.map(t => (
              <button key={t.id} onClick={() => setActive(t.id)}
                className={`px-6 py-3 text-base font-body font-semibold rounded-sm border-2 transition-all duration-200
                  ${active === t.id
                    ? 'bg-navy text-white border-navy'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-navy hover:text-navy'}`}>
                {t.label}
              </button>
            ))}
          </div>

          {/* Gallery */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {current?.clients.map((c, i) => (
              <div key={i} className="card overflow-hidden group aspect-square">
                <div className="relative w-full h-full">
                  <img src={c.img} alt={c.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <div className="absolute inset-0 bg-navy/70 opacity-0 group-hover:opacity-100
                                  transition-opacity duration-300 flex items-end p-3">
                    <p className="font-body font-semibold text-white text-sm leading-tight">{c.name}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-navy py-20">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-8">
          <div>
            <h2 className="font-display font-bold text-white text-4xl sm:text-5xl leading-tight mb-3">
              Want to work with us?
            </h2>
            <p className="text-white/70 text-lg">Let's discuss your next project.</p>
          </div>
          <Link to="/contact" className="btn-primary flex items-center gap-2 flex-shrink-0">
            Contact Us <ArrowRight size={18} />
          </Link>
        </div>
      </section>
    </main>
  );
};

export default Projects;
