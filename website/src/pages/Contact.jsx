import React, { useState, useRef, useEffect } from 'react';
import { MapPin, Phone, Mail, Facebook, Send, CheckCircle, AlertCircle } from 'lucide-react';
import { submitContactForm } from '../services/contactService';

const useReveal = () => {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('active'); obs.unobserve(el); } }, { threshold: 0.1 });
    obs.observe(el); return () => obs.disconnect();
  }, []);
  return ref;
};

const offices = [
  { city: 'Bacolod',  address: 'Warlen Building, Greenplains Alijis National Road, Bacolod City 6100, Negros Occidental', phone: '0919-991-0946' },
  { city: 'Iloilo',   address: 'Corner El 98 St. & Aquino Drive, Taft North Mandurriao, Iloilo City',                     phone: '0998-553-2788' },
  { city: 'Palawan',  address: 'Door A, Plaza Feliz, National Highway, San Pedro, Puerto Princessa, Palawan',              phone: '0920-739-2275' },
  { city: 'Makati',   address: 'Gen. G. Del Pilar St, Makati City, Metro Manila',                                          phone: '0917-3100-745' },
];

const Contact = () => {
  const [form, setForm]     = useState({ first_name: '', last_name: '', email: '', message: '' });
  const [status, setStatus] = useState('idle');
  const [error, setError]   = useState('');
  const formRef             = useReveal();
  const officesRef          = useReveal();

  const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value });
  const handleSubmit = async e => {
    e.preventDefault(); setStatus('loading'); setError('');
    try {
      await submitContactForm(form);
      setStatus('success');
      setForm({ first_name: '', last_name: '', email: '', message: '' });
    } catch (err) {
      setStatus('idle');
      setError(err.message || 'Something went wrong. Please try again.');
    }
  };

  return (
    <main className="pt-20">
      <section className="bg-navy py-24">
        <div className="max-w-6xl mx-auto px-6">
          <p className="section-label text-orange mb-4">Reach Out</p>
          <h1 className="font-display font-bold text-white text-5xl sm:text-6xl lg:text-7xl leading-tight mb-6">
            Get In Touch
          </h1>
          <p className="text-white/70 text-xl max-w-2xl leading-relaxed">
            Have a project in mind or need a quote? Fill out the form below and we will get back to you as soon as possible.
          </p>
        </div>
      </section>
      <div className="h-2 bg-orange" />

      {/* Form + Info */}
      <section className="py-24 bg-white">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-5 gap-16">

          {/* Info */}
          <div className="lg:col-span-2 space-y-8">
            <div>
              <p className="section-label mb-3">Contact Information</p>
              <h2 className="section-title text-4xl text-navy mb-4">We're Here to Help</h2>
              <span className="accent-bar mb-6" />
              <p className="text-gray-600 text-lg leading-relaxed">
                Reach us through any of the channels below, or use the form to send us a message directly.
              </p>
            </div>
            <div className="space-y-6">
              <a href="mailto:deka_bcd.sservice@yahoo.com"
                className="flex items-center gap-4 group">
                <div className="w-12 h-12 bg-navy rounded-sm flex items-center justify-center flex-shrink-0
                                group-hover:bg-orange transition-colors duration-200">
                  <Mail size={20} className="text-white" />
                </div>
                <div>
                  <p className="text-sm font-body font-bold uppercase tracking-wider text-gray-400">Email</p>
                  <p className="text-gray-700 text-base font-body">deka_bcd.sservice@yahoo.com</p>
                </div>
              </a>
              <a href="https://facebook.com/dekasalesofficialpage" target="_blank" rel="noreferrer"
                className="flex items-center gap-4 group">
                <div className="w-12 h-12 bg-navy rounded-sm flex items-center justify-center flex-shrink-0
                                group-hover:bg-orange transition-colors duration-200">
                  <Facebook size={20} className="text-white" />
                </div>
                <div>
                  <p className="text-sm font-body font-bold uppercase tracking-wider text-gray-400">Facebook</p>
                  <p className="text-gray-700 text-base font-body">@dekasalesofficialpage</p>
                </div>
              </a>
            </div>
          </div>

          {/* Form */}
          <div ref={formRef} className="reveal lg:col-span-3">
            {status === 'success' ? (
              <div className="flex flex-col items-center justify-center py-20 text-center
                              border-2 border-dashed border-gray-200 rounded-sm">
                <CheckCircle size={56} className="text-green-500 mb-4" />
                <h3 className="font-display font-bold text-navy text-3xl mb-2">Message Sent!</h3>
                <p className="text-gray-500 text-lg">Thank you. We will get back to you shortly.</p>
                <button onClick={() => setStatus('idle')} className="btn-primary mt-8">
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {error && (
                  <div className="flex items-start gap-3 px-5 py-4 bg-red-50 border-2 border-red-200 rounded-sm">
                    <AlertCircle size={18} className="text-red mt-0.5 flex-shrink-0" />
                    <p className="text-red text-base font-body">{error}</p>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {[['first_name','First Name','Juan'], ['last_name','Last Name','Dela Cruz']].map(([name, label, ph]) => (
                    <div key={name}>
                      <label className="block text-base font-body font-semibold text-gray-700 mb-2">
                        {label} <span className="text-red">*</span>
                      </label>
                      <input type="text" name={name} value={form[name]} onChange={handleChange}
                        required placeholder={ph}
                        className="w-full border-2 border-gray-200 rounded-sm px-5 py-4 text-base font-body
                                   focus:outline-none focus:border-navy transition-colors" />
                    </div>
                  ))}
                </div>
                <div>
                  <label className="block text-base font-body font-semibold text-gray-700 mb-2">
                    Email Address <span className="text-red">*</span>
                  </label>
                  <input type="email" name="email" value={form.email} onChange={handleChange}
                    required placeholder="juan@company.com"
                    className="w-full border-2 border-gray-200 rounded-sm px-5 py-4 text-base font-body
                               focus:outline-none focus:border-navy transition-colors" />
                </div>
                <div>
                  <label className="block text-base font-body font-semibold text-gray-700 mb-2">
                    Message <span className="text-red">*</span>
                  </label>
                  <textarea name="message" value={form.message} onChange={handleChange}
                    required rows={6} placeholder="Tell us about your project..."
                    className="w-full border-2 border-gray-200 rounded-sm px-5 py-4 text-base font-body
                               focus:outline-none focus:border-navy transition-colors resize-none" />
                </div>
                <button type="submit" disabled={status === 'loading'}
                  className="btn-primary flex items-center gap-2 w-full sm:w-auto justify-center
                             disabled:opacity-50 disabled:cursor-not-allowed">
                  {status === 'loading'
                    ? 'Sending...'
                    : <><Send size={18} /> Send Message</>}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Offices */}
      <section ref={officesRef} className="reveal bg-gray-50 py-20 border-t border-gray-100">
        <div className="max-w-6xl mx-auto px-6">
          <p className="section-label mb-3 text-center">Our Locations</p>
          <h2 className="section-title text-4xl sm:text-5xl text-center mb-12">Find an Office</h2>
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
        </div>
      </section>
    </main>
  );
};

export default Contact;
