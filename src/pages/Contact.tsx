import React, { useState } from 'react';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import { isValidEmail, isValidIndianPhone } from '../utils/formatters.ts';
import { 
  MapPin, 
  Phone, 
  Mail, 
  Clock, 
  Send, 
  CheckCircle2, 
  AlertCircle,
  ExternalLink,
  Building2 
} from 'lucide-react';

export const Contact: React.FC = () => {
  const { siteSettings, submitContactInquiry } = useCollegeData();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    if (formError) setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Validation
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      setFormError('Please enter a valid full name (minimum 2 characters).');
      return;
    }

    if (!isValidEmail(formData.email)) {
      setFormError('Please provide a valid email address.');
      return;
    }

    if (formData.phone && !isValidIndianPhone(formData.phone)) {
      setFormError('Please provide a valid contact telephone number.');
      return;
    }

    if (!formData.subject.trim() || formData.subject.trim().length < 3) {
      setFormError('Please provide a subject for your inquiry.');
      return;
    }

    if (!formData.message.trim() || formData.message.trim().length < 10) {
      setFormError('Please provide your detailed message or inquiry (minimum 10 characters).');
      return;
    }

    setIsSubmitting(true);

    try {
      await submitContactInquiry({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        subject: formData.subject.trim(),
        message: formData.message.trim()
      });

      setSuccessMessage(true);
      setFormData({
        name: '',
        email: '',
        phone: '',
        subject: '',
        message: ''
      });
    } catch (err: any) {
      console.error('Contact inquiry submission error:', err);
      setFormError('Unable to send inquiry. Please check your connection or contact the Principal’s office directly at 08472-258022.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto space-y-12">
        
        {/* Header */}
        <div className="border-b border-slate-200 pb-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-900 mb-1">
            <Building2 className="w-4 h-4" />
            <span>Campus Communication</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
            Contact & Institutional Location
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
            Reach out to the administrative office of K.C.T. Engineering College, Kalaburagi, for admission guidance, academic verifications, and general institutional inquiries.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          
          {/* Column 1: Institutional Contact Directory */}
          <div className="lg:col-span-5 space-y-6">
            
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
              <h2 className="font-serif text-xl font-bold text-slate-900 border-b border-slate-100 pb-3">
                Principal’s Office & Campus Address
              </h2>

              <div className="space-y-4 text-xs sm:text-sm text-slate-700">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-900 block mb-0.5">Campus Location</strong>
                    <p className="text-slate-600 leading-relaxed">
                      K.C.T. Engineering College<br />
                      K.C.T. Campus, Qamar-ul-Islam Colony, Roza B,<br />
                      Kalaburagi, Karnataka 585104, India.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-2">
                  <Phone className="w-5 h-5 text-blue-900 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-900 block mb-0.5">Telephone & Landline</strong>
                    <p className="text-slate-600">
                      Principal’s Office: <a href="tel:08472-258022" className="text-blue-900 font-semibold hover:underline">08472-258022</a>
                    </p>
                    {siteSettings.alternatePhone && (
                      <p className="text-slate-500 text-xs mt-0.5">
                        Alternate: {siteSettings.alternatePhone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-2">
                  <Mail className="w-5 h-5 text-blue-900 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-900 block mb-0.5">Official Inquiries Email</strong>
                    <a 
                      href={`mailto:${siteSettings.email}`} 
                      className="text-blue-900 font-semibold hover:underline break-all"
                    >
                      {siteSettings.email}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-2">
                  <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-900 block mb-0.5">Office & Working Hours</strong>
                    <p className="text-slate-600">
                      {siteSettings.officeHours}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
                <span>Official Web Reference: </span>
                <a 
                  href="https://kctengineering.edu.in/" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="text-blue-900 font-semibold hover:underline inline-flex items-center gap-1 ml-1"
                >
                  <span>kctengineering.edu.in</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Travel / Railway & Bus Note */}
            <div className="p-6 bg-slate-100 rounded-2xl border border-slate-200 text-xs text-slate-600 space-y-2">
              <strong className="text-slate-900 block font-serif text-sm">How to Reach K.C.T. Campus</strong>
              <p className="leading-relaxed">
                The college is conveniently accessible from Kalaburagi Central Railway Station (approx. 4 km) and the Central Bus Stand. Local auto-rickshaws and city buses operate regularly towards Qamar-ul-Islam Colony and Roza B.
              </p>
            </div>

          </div>

          {/* Column 2: Interactive Contact Form */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 shadow-xs">
            <h2 className="font-serif text-2xl font-bold text-slate-900 mb-2">
              Send an Official Inquiry
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mb-6 leading-relaxed">
              Submit your academic questions, admission queries, or institutional communication. Our administrative staff will review your message.
            </p>

            {successMessage && (
              <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-900 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block mb-1">Inquiry Submitted Successfully!</strong>
                  Your message has been received by the college office. We will respond to the email address provided. For urgent matters, call 08472-258022.
                </div>
              </div>
            )}

            {formError && (
              <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Your Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g. Mohammed Adil"
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="e.g. yourname@example.com"
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Phone / Mobile Number
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="e.g. 08472-258022 or 9876543210"
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="subject" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Subject of Inquiry <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="subject"
                    name="subject"
                    required
                    value={formData.subject}
                    onChange={handleChange}
                    placeholder="e.g. Admission Eligibility / Documents"
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="message" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Detailed Message / Question <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="message"
                  name="message"
                  rows={4}
                  required
                  value={formData.message}
                  onChange={handleChange}
                  placeholder="Please write your detailed query here..."
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 leading-relaxed"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-3 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold text-xs sm:text-sm rounded-xl shadow-xs transition-colors inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <Send className="w-4 h-4 text-amber-400" />
                  <span>{isSubmitting ? 'Transmitting...' : 'Send Inquiry Message'}</span>
                </button>
              </div>

            </form>
          </div>

        </div>

      </div>
    </div>
  );
};
