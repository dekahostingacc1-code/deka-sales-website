import React, { useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, MapPin, ArrowRight } from 'lucide-react';

const useReveal = () => {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('active'); obs.unobserve(el); } }, { threshold: 0.1 });
    obs.observe(el); return () => obs.disconnect();
  }, []);
  return ref;
};

const openings = [
  { title: 'HVAC Technician',          location: 'Bacolod / Iloilo', type: 'Full-time', dept: 'Technical'   },
  { title: 'Fire Protection Engineer', location: 'Bacolod',          type: 'Full-time', dept: 'Engineering' },
  { title: 'Stainless Fabricator',     location: 'Nationwide',       type: 'Full-time', dept: 'Fabrication' },
  { title: 'Electrical Engineer',      location: 'Iloilo / Makati',  type: 'Full-time', dept: 'Engineering' },
  { title: 'Project Manager',          location: 'Bacolod',          type: 'Full-time', dept: 'Management'  },
  { title: 'Sales Representative',     location: 'Nationwide',       type: 'Full-time', dept: 'Sales'       },
];

const perks = [
  { icon: '💼', title: 'Competitive Salary',   desc: 'Industry-competitive pay with performance bonuses'       },
  { icon: '🏥', title: 'Health Coverage',       desc: 'HMO coverage for you and your dependents'               },
  { icon: '📈', title: 'Career Growth',         desc: 'Training programs and opportunities to grow within'      },
  { icon: '🌍', title: 'Nationwide Work',       desc: 'Exposure across multiple regions in the Philippines'     },
];

const Careers = () => {
  const perksRef    = useReveal();
  const openingsRef = useReveal();

  return (
    <main className="pt-20">
      <section className="bg-navy py-24">
        <div className="max-w-6xl mx-auto px-6">
          <p className="section-label text-orange mb-4">Join the Team</p>
          <h1 className="font-display font-bold text-white text-5xl sm:text-6xl lg:text-7xl leading-tight mb-6">
            Careers at Deka
          </h1>
          <p className="text-white/70 text-xl max-w-2xl leading-relaxed">
            We are looking for skilled, passionate, and dedicated individuals to be part of a company that builds the Philippines.
          </p>
        </div>
      </section>
      <div className="h-2 bg-orange" />

      {/* Perks */}
      <section className="py-24 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-14">
            <p className="section-label mb-3">Why Work With Us</p>
            <h2 className="section-title text-4xl sm:text-5xl">The Deka Advantage</h2>
            <span className="accent-bar mx-auto mt-4" />
          </div>
          <div ref={perksRef} className="reveal grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {perks.map(p => (
              <div key={p.title} className="card p-8 text-center">
                <div className="text-5xl mb-4">{p.icon}</div>
                <h3 className="font-display font-bold text-navy text-2xl mb-3">{p.title}</h3>
                <p className="text-gray-600 text-base leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Openings */}
      <section className="py-24 bg-gray-50 border-t border-gray-100">
        <div className="max-w-6xl mx-auto px-6">
          <p className="section-label mb-3">Now Hiring</p>
          <h2 className="section-title text-4xl sm:text-5xl mb-12">Open Positions</h2>
          <div ref={openingsRef} className="reveal space-y-4">
            {openings.map((job, i) => (
              <div key={i} className="card p-6 flex flex-col sm:flex-row items-start sm:items-center
                                      justify-between gap-4">
                <div className="flex items-start gap-5">
                  <div className="w-12 h-12 bg-navy rounded-sm flex items-center justify-center flex-shrink-0">
                    <Briefcase size={20} className="text-orange" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-navy text-2xl">{job.title}</h3>
                    <div className="flex flex-wrap items-center gap-3 mt-1.5">
                      <span className="flex items-center gap-1 text-gray-500 text-base font-body">
                        <MapPin size={14} />{job.location}
                      </span>
                      <span className="bg-navy/10 text-navy text-sm px-3 py-1 font-body font-semibold rounded-full">
                        {job.type}
                      </span>
                      <span className="bg-orange/10 text-orange text-sm px-3 py-1 font-body font-semibold rounded-full">
                        {job.dept}
                      </span>
                    </div>
                  </div>
                </div>
                <Link to="/contact"
                  className="btn-primary flex items-center gap-2 flex-shrink-0 text-sm py-3 px-6">
                  Apply Now <ArrowRight size={16} />
                </Link>
              </div>
            ))}
          </div>
          <p className="text-gray-500 text-base mt-10 text-center">
            Don't see a matching position?{' '}
            <a href="mailto:deka_bcd.sservice@yahoo.com"
              className="text-orange font-semibold hover:underline">
              Send us your resume
            </a>
          </p>
        </div>
      </section>
    </main>
  );
};

export default Careers;
