import React, { useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle } from 'lucide-react';

const useReveal = () => {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('active'); obs.unobserve(el); } }, { threshold: 0.1 });
    obs.observe(el); return () => obs.disconnect();
  }, []);
  return ref;
};

const values = [
  { title: 'Excellence',  desc: 'We set and uphold the highest standards in every project we undertake.'     },
  { title: 'Integrity',   desc: 'Honest dealings and transparent communication with every client we serve.'  },
  { title: 'Innovation',  desc: 'We embrace better methods and technologies to improve project outcomes.'     },
  { title: 'Safety',      desc: 'A safe worksite is non-negotiable — for our team and for our clients.'       },
];

const milestones = [
  { year: '1990s', event: 'Founded in Bacolod City, Negros Occidental',                              bg: 'bg-orange',  text: 'text-white' },
  { year: '2000s', event: 'Expanded services to Iloilo and Palawan regions',                          bg: 'bg-red',     text: 'text-white' },
  { year: '2010s', event: 'Completed major hospital and mall installations across the Visayas',       bg: 'bg-white',   text: 'text-navy'  },
  { year: '2020+', event: 'Nationwide operations with 4 offices and continuously growing',            bg: 'bg-orange',  text: 'text-white' },
];

const About = () => {
  const valuesRef    = useReveal();
  const timelineRef  = useReveal();
  const missionRef   = useReveal();

  return (
    <main className="pt-20">

      {/* Hero */}
      <section className="bg-navy py-24">
        <div className="max-w-6xl mx-auto px-6">
          <p className="section-label text-orange mb-4">Who We Are</p>
          <h1 className="font-display font-bold text-white text-5xl sm:text-6xl lg:text-7xl leading-tight mb-6">
            About Deka Sales
          </h1>
          <p className="text-white/70 text-xl max-w-2xl leading-relaxed">
            Warlen Industrial Sales Corporation — a trusted Filipino company delivering world-class mechanical, electrical, and civil works since the 1990s.
          </p>
        </div>
      </section>
      <div className="h-2 bg-orange" />

      {/* Story */}
      <section className="py-24 bg-white">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div>
            <p className="section-label mb-3">Our Story</p>
            <h2 className="section-title text-4xl sm:text-5xl mb-6">Continuously Growing</h2>
            <span className="accent-bar mb-8" />
            <p className="text-gray-700 text-lg leading-relaxed mb-5">
              Deka Sales Repair &amp; Contracting Services is a division of Warlen Industrial Sales Corporation — built on decades of hands-on experience serving businesses across the Philippines.
            </p>
            <p className="text-gray-600 text-base leading-relaxed mb-8">
              We specialize in airconditioning, fire protection, ventilation, electrical works, civil works, stainless fabrication, kitchen equipment, and refrigeration — serving hospitals, malls, commercial buildings, and more.
            </p>
            <ul className="space-y-4">
              {[
                'Highly trained technicians and engineers',
                'End-to-end project management',
                'Multi-disciplinary MEP capabilities',
                'Offices in Bacolod, Iloilo, Palawan, and Makati',
              ].map(item => (
                <li key={item} className="flex items-start gap-3 text-gray-700 text-base">
                  <CheckCircle size={20} className="text-orange mt-0.5 flex-shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <img src="/images/civil-works.jpg" alt="Our work"
            className="w-full aspect-[4/3] object-cover rounded-sm shadow-lg" />
        </div>
      </section>

      {/* Mission & Vision */}
      <section ref={missionRef} className="reveal bg-gray-50 py-24 border-t border-gray-100">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-navy rounded-sm p-10">
            <p className="section-label text-orange mb-3">What Drives Us</p>
            <h2 className="font-display font-bold text-white text-4xl mb-4">Our Mission</h2>
            <div className="w-12 h-1 bg-orange mb-6" />
            <p className="text-white/80 text-xl leading-relaxed">
              "To provide excellent service all the time by promoting excellent standards in all aspects of operations."
            </p>
          </div>
          <div className="bg-red rounded-sm p-10">
            <p className="section-label text-white/70 mb-3">Where We're Headed</p>
            <h2 className="font-display font-bold text-white text-4xl mb-4">Our Vision</h2>
            <div className="w-12 h-1 bg-white/40 mb-6" />
            <p className="text-white/80 text-xl leading-relaxed">
              "To be the leading MEP contractor in the Philippines, recognized for quality, reliability, and innovation in every project."
            </p>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-24 bg-white border-t border-gray-100">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-14">
            <p className="section-label mb-3">What We Stand For</p>
            <h2 className="section-title text-4xl sm:text-5xl">Our Core Values</h2>
            <span className="accent-bar mx-auto mt-4" />
          </div>
          <div ref={valuesRef} className="reveal grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((v, i) => (
              <div key={v.title} className="card p-8 text-center">
                <div className="w-12 h-12 bg-orange rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="font-display font-bold text-white text-lg">0{i + 1}</span>
                </div>
                <h3 className="font-display font-bold text-navy text-2xl mb-3">{v.title}</h3>
                <p className="text-gray-600 text-base leading-relaxed">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section className="bg-gray-50 py-24 border-t border-gray-100">
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-14">
            <p className="section-label mb-3">Our Journey</p>
            <h2 className="section-title text-4xl sm:text-5xl">Company Milestones</h2>
            <span className="accent-bar mx-auto mt-4" />
          </div>
          <div ref={timelineRef} className="reveal space-y-6">
            {milestones.map((m, i) => (
              <div key={i} className="flex items-start gap-6 bg-white border border-gray-200 rounded-sm p-6 shadow-sm">
                <div className={`${m.bg} ${m.text} font-display font-bold text-base px-4 py-3
                                 rounded-sm flex-shrink-0 min-w-[80px] text-center`}>
                  {m.year}
                </div>
                <p className="text-gray-700 text-lg leading-relaxed self-center">{m.event}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-orange py-16">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="font-display font-bold text-white text-4xl leading-tight">
              Ready to start your project?
            </h2>
            <p className="text-white/80 text-lg mt-1">Get in touch with our team today.</p>
          </div>
          <Link to="/contact"
            className="bg-white text-orange font-body font-bold uppercase tracking-wide
                       px-8 py-4 text-base rounded-sm flex items-center gap-2
                       hover:bg-gray-50 transition-colors flex-shrink-0">
            Contact Us <ArrowRight size={18} />
          </Link>
        </div>
      </section>
    </main>
  );
};

export default About;
