import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Facebook, ArrowRight } from 'lucide-react';

const Footer = () => (
  <footer className="bg-navy text-white">

    {/* Orange top accent */}
    <div className="h-1.5 bg-orange" />

    {/* Main footer */}
    <div className="max-w-6xl mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">

      {/* Brand */}
      <div className="lg:col-span-1">
        <Link to="/" className="flex items-center gap-3 mb-6">
          <img src="/images/deka-logo.png" alt="Deka Sales"
            className="h-12 w-auto brightness-200 object-contain" />
          <div>
            <span className="block font-display font-bold text-white text-xl leading-tight">Deka Sales</span>
            <span className="block text-sm text-white/50 mt-0.5">Repair &amp; Contracting</span>
          </div>
        </Link>
        <p className="text-white/60 text-base leading-relaxed">
          Warlen Industrial Sales Corporation — trusted partner for MEP and civil works across the Philippines.
        </p>
        <div className="flex gap-3 mt-6">
          <a href="https://facebook.com/dekasalesofficialpage" target="_blank" rel="noreferrer"
            className="w-11 h-11 border border-white/20 flex items-center justify-center
                       hover:bg-orange hover:border-orange transition-all duration-200 text-white/50 hover:text-white">
            <Facebook size={18} />
          </a>
          <a href="mailto:deka_bcd.sservice@yahoo.com"
            className="w-11 h-11 border border-white/20 flex items-center justify-center
                       hover:bg-orange hover:border-orange transition-all duration-200 text-white/50 hover:text-white">
            <Mail size={18} />
          </a>
        </div>
      </div>

      {/* Quick links */}
      <div>
        <h4 className="font-display font-bold text-white text-xl mb-5 pb-3 border-b border-white/10">
          Quick Links
        </h4>
        <ul className="space-y-3">
          {[['/', 'Home'], ['/products', 'Products & Services'], ['/projects', 'Projects'],
            ['/about', 'About Us'], ['/careers', 'Careers'], ['/contact', 'Contact']].map(([to, label]) => (
            <li key={to}>
              <Link to={to}
                className="text-white/60 text-base hover:text-orange transition-colors flex items-center gap-2">
                <ArrowRight size={14} className="flex-shrink-0" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* Services */}
      <div>
        <h4 className="font-display font-bold text-white text-xl mb-5 pb-3 border-b border-white/10">
          Our Services
        </h4>
        <ul className="space-y-3">
          {['Air Conditioning', 'Fire Protection', 'Ventilation', 'Electrical Works',
            'Civil Works', 'Stainless Fabrication', 'Kitchen Equipment', 'Refrigeration'].map(s => (
            <li key={s} className="text-white/60 text-base flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-orange rounded-full flex-shrink-0" />
              {s}
            </li>
          ))}
        </ul>
      </div>

      {/* Contact */}
      <div>
        <h4 className="font-display font-bold text-white text-xl mb-5 pb-3 border-b border-white/10">
          Contact Us
        </h4>
        <div className="space-y-4">
          <a href="mailto:deka_bcd.sservice@yahoo.com"
            className="flex items-start gap-3 text-white/60 text-base hover:text-orange transition-colors">
            <Mail size={18} className="text-orange mt-0.5 flex-shrink-0" />
            deka_bcd.sservice@yahoo.com
          </a>
          <a href="https://facebook.com/dekasalesofficialpage" target="_blank" rel="noreferrer"
            className="flex items-start gap-3 text-white/60 text-base hover:text-orange transition-colors">
            <Facebook size={18} className="text-orange mt-0.5 flex-shrink-0" />
            @dekasalesofficialpage
          </a>
          {[
            { city: 'Bacolod', phone: '0919-991-0946' },
            { city: 'Iloilo',  phone: '0998-553-2788' },
            { city: 'Palawan', phone: '0920-739-2275' },
          ].map(o => (
            <div key={o.city} className="flex items-center gap-3">
              <Phone size={16} className="text-orange flex-shrink-0" />
              <div>
                <span className="text-white font-semibold text-sm">{o.city}:</span>{' '}
                <span className="text-white/60 text-sm">{o.phone}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>

    {/* Bottom bar */}
    <div className="border-t border-white/10">
      <div className="max-w-6xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="text-white/40 text-sm font-body">
          &copy; {new Date().getFullYear()} Warlen Industrial Sales Co. All Rights Reserved.
        </p>
        <a href={`${import.meta.env.VITE_SYSTEM_URL}/login`} target="_blank" rel="noreferrer"
          className="text-white/40 text-sm hover:text-white/70 transition-colors font-body">
          Employee Portal
        </a>
      </div>
    </div>
  </footer>
);

export default Footer;
