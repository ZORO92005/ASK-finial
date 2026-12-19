import { FormEvent, useState } from 'react';
import { SplitLines } from './motion/SplitLines';
import { SplitWords } from './motion/SplitWords';
import { HairlineRule } from './motion/HairlineRule';

const PROJECT_TYPES = [
  'Private Residence',
  'Courtyard Villa',
  'Interior Architecture',
  'Commercial / Pavilion',
  'Architectural Consultation',
];

export function ContactSection() {
  const [projectType, setProjectType] = useState(PROJECT_TYPES[0]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [preparedMailto, setPreparedMailto] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Please share a brief project outline (at least 10 characters).');
      return;
    }

    const subject = encodeURIComponent(`[MARK3 Enquiry] ${projectType} — ${name.trim()}`);
    const body = encodeURIComponent(
      `Name: ${name.trim()}\nEmail: ${email.trim()}\nProject Type: ${projectType}\n\n${message.trim()}`
    );
    setPreparedMailto(`mailto:studio@mark3.arch?subject=${subject}&body=${body}`);
  };

  return (
    <section
      id="contact"
      className="relative bg-[#F5F3EE] text-[#0E0E0D] border-x-[12px] md:border-x-[18px] border-[#0E0E0D] px-6 md:px-14 py-24 md:py-36"
    >
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
        <div className="lg:col-span-5">
          <SplitLines
            lines={['07 / Project Enquiry']}
            as="div"
            className="font-mono-arch text-xs tracking-[0.2em] uppercase text-[#A68966] mb-3"
          />
          <SplitLines
            lines={['Discuss a', 'New Commission']}
            as="h2"
            className="font-display text-4xl sm:text-5xl md:text-6xl leading-[0.98] mb-6"
          />
          <SplitWords
            text="We accept a focused number of residential, cultural, and interior commissions each year. Share your site context and timeline to initiate a conversation."
            className="text-sm md:text-base text-[#5C5952] leading-relaxed mb-10 max-w-md"
          />

          <HairlineRule className="mb-6" />
          <div className="space-y-4 font-mono-arch text-xs tracking-[0.14em] uppercase">
            <div>
              <span className="block text-[#5C5952] mb-1">Studio</span>
              <span>Indore · Worldwide Commissions</span>
            </div>
            <div>
              <span className="block text-[#5C5952] mb-1">Direct Email</span>
              <a href="mailto:studio@mark3.arch" className="hover:text-[#A68966] transition-colors">
                studio@mark3.arch
              </a>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          {preparedMailto ? (
            <div className="border border-[#0E0E0D]/20 bg-[#EAE6DD] p-8 md:p-10">
              <div className="font-mono-arch text-xs tracking-[0.18em] uppercase text-[#A68966] mb-3">
                Enquiry Prepared
              </div>
              <h3 className="font-display text-3xl md:text-4xl mb-4">
                Ready to send via your email client
              </h3>
              <p className="text-sm text-[#5C5952] leading-relaxed mb-6">
                This static studio site has validated and formatted your enquiry for{' '}
                <span className="text-[#0E0E0D] font-medium">{projectType}</span>. Click below to open your email application and transmit directly to{' '}
                <span className="text-[#0E0E0D]">studio@mark3.arch</span>.
              </p>
              <div className="flex flex-wrap gap-4">
                <a
                  href={preparedMailto}
                  className="bg-[#0E0E0D] text-[#F5F3EE] px-6 py-3 font-mono-arch text-xs tracking-[0.16em] uppercase hover:bg-[#A68966] hover:text-[#0E0E0D] transition-colors"
                >
                  Open Email Client →
                </a>
                <button
                  type="button"
                  onClick={() => setPreparedMailto(null)}
                  className="border border-[#0E0E0D]/30 px-6 py-3 font-mono-arch text-xs tracking-[0.16em] uppercase hover:border-[#0E0E0D] cursor-pointer"
                >
                  Edit Enquiry
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              <div>
                <label className="block font-mono-arch text-[11px] tracking-[0.16em] uppercase text-[#5C5952] mb-3">
                  Project Typology
                </label>
                <div className="flex flex-wrap gap-2">
                  {PROJECT_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setProjectType(type)}
                      className={`px-3.5 py-2 text-xs tracking-[0.06em] border transition-colors cursor-pointer ${
                        projectType === type
                          ? 'bg-[#0E0E0D] text-[#F5F3EE] border-[#0E0E0D]'
                          : 'bg-transparent text-[#0E0E0D] border-[#0E0E0D]/20 hover:border-[#0E0E0D]'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label
                    htmlFor="enquiry-name"
                    className="block font-mono-arch text-[11px] tracking-[0.16em] uppercase text-[#5C5952] mb-2"
                  >
                    Name *
                  </label>
                  <input
                    id="enquiry-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    required
                    className="w-full bg-transparent border-b border-[#0E0E0D]/25 py-3 text-sm focus:outline-none focus:border-[#A68966] transition-colors"
                  />
                </div>
                <div>
                  <label
                    htmlFor="enquiry-email"
                    className="block font-mono-arch text-[11px] tracking-[0.16em] uppercase text-[#5C5952] mb-2"
                  >
                    Email *
                  </label>
                  <input
                    id="enquiry-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                    required
                    className="w-full bg-transparent border-b border-[#0E0E0D]/25 py-3 text-sm focus:outline-none focus:border-[#A68966] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="enquiry-message"
                  className="block font-mono-arch text-[11px] tracking-[0.16em] uppercase text-[#5C5952] mb-2"
                >
                  Site &amp; Project Brief *
                </label>
                <textarea
                  id="enquiry-message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Location, approximate area, and target timeline..."
                  required
                  className="w-full bg-transparent border-b border-[#0E0E0D]/25 py-3 text-sm focus:outline-none focus:border-[#A68966] transition-colors resize-y"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs font-mono-arch text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="bg-[#0E0E0D] text-[#F5F3EE] px-8 py-4 font-mono-arch text-xs tracking-[0.18em] uppercase hover:bg-[#A68966] hover:text-[#0E0E0D] transition-colors cursor-pointer"
              >
                Prepare Enquiry →
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
