import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar   from './components/Navbar';
import Footer   from './components/Footer';
import Home     from './pages/Home';
import Products from './pages/Products';
import Projects from './pages/Projects';
import About    from './pages/About';
import Careers  from './pages/Careers';
import Contact  from './pages/Contact';

function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <Routes>
        <Route path="/"         element={<Home />}     />
        <Route path="/products" element={<Products />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/about"    element={<About />}    />
        <Route path="/careers"  element={<Careers />}  />
        <Route path="/contact"  element={<Contact />}  />
      </Routes>
      <Footer />
    </BrowserRouter>
  );
}

export default App;
