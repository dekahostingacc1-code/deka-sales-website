/**
 * contactService.js
 * Frontend API call for the public contact form (Contact.jsx).
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

/** POST /contact — { first_name, last_name, email, message } */
export async function submitContactForm(form) {
  const res = await fetch(`${BASE_URL}/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(form),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || `Request failed with status ${res.status}`);
  }

  return data;
}
