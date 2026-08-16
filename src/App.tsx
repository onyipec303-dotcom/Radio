import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { CustomerPhotoSection } from './components/CustomerPhotoSection';
import { FeatureHighlights } from './components/FeatureHighlights';
import { PricingOffers } from './components/PricingOffers';
import { OrderForm } from './components/OrderForm';
import { OrderSuccessModal } from './components/OrderSuccessModal';
import { GoogleSheetGuideModal } from './components/GoogleSheetGuideModal';
import { AdminLeadsModal } from './components/AdminLeadsModal';
import { Footer } from './components/Footer';
import { OrderFormInputs, LeadOrder, AppConfig } from './types';

export default function App() {
  const [selectedQuantity, setSelectedQuantity] = useState<'1 Unit' | '2 Units'>('1 Unit');
  const [selectedAmount, setSelectedAmount] = useState<'N30,000' | 'N55,000'>('N30,000');
  
  const [leads, setLeads] = useState<LeadOrder[]>([]);
  const [config, setConfig] = useState<AppConfig>({
    googleSheetWebhookUrl: '',
    whatsappNumber: '08068515242',
  });

  const [activeLead, setActiveLead] = useState<LeadOrder | null>(null);
  const [activeWhatsappUrl, setActiveWhatsappUrl] = useState<string>('');

  const [isSheetGuideOpen, setIsSheetGuideOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  const orderFormRef = useRef<HTMLDivElement>(null);

  // Fetch initial config and leads & check for admin URL parameter
  useEffect(() => {
    fetchConfig();
    fetchLeads();

    const urlParams = new URLSearchParams(window.location.search);
    if (
      urlParams.get('admin') === 'true' ||
      urlParams.get('admin') === '1' ||
      window.location.hash === '#admin'
    ) {
      setShowAdmin(true);
    }

    // Keyboard shortcut Ctrl+Shift+A to toggle admin mode secretly
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        setShowAdmin((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const fetchConfig = async () => {
    try {
      const res = await fetch('/api/config');
      if (res.ok) {
        const data = await res.json();
        setConfig(data);
      }
    } catch (e) {
      console.error('Error fetching config:', e);
    }
  };

  const fetchLeads = async () => {
    try {
      const res = await fetch('/api/leads');
      if (res.ok) {
        const data = await res.json();
        setLeads(data);
      }
    } catch (e) {
      console.error('Error fetching leads:', e);
    }
  };

  const handleSelectPackage = (qty: '1 Unit' | '2 Units', amount: 'N30,000' | 'N55,000') => {
    setSelectedQuantity(qty);
    setSelectedAmount(amount);
  };

  const handleScrollToForm = () => {
    if (orderFormRef.current) {
      orderFormRef.current.scrollIntoView({ behavior: 'smooth' });
    } else {
      const el = document.getElementById('order-form-section');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSaveConfig = async (newConfig: AppConfig) => {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newConfig),
    });
    if (!res.ok) {
      throw new Error('Failed to save configuration');
    }
    const data = await res.json();
    setConfig(data.config);
  };

  const handleSubmitLead = async (inputs: OrderFormInputs) => {
    const res = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(inputs),
    });

    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to process order submission');
    }

    const data = await res.json();
    if (data.success && data.lead) {
      setActiveLead(data.lead);
      setActiveWhatsappUrl(data.whatsappUrl);
      setLeads((prev) => [data.lead, ...prev]);
      return { lead: data.lead, whatsappUrl: data.whatsappUrl };
    } else {
      throw new Error('Order submission returned unexpected response');
    }
  };

  const handleResyncLead = async (id: string) => {
    try {
      const res = await fetch('/api/leads/resync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        await fetchLeads();
      }
    } catch (e) {
      console.error('Error re-syncing lead:', e);
    }
  };

  const handleUpdateStatus = async (id: string, status: LeadOrder['status']) => {
    try {
      const res = await fetch(`/api/leads/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setLeads((prev) =>
          prev.map((l) => (l.id === id ? { ...l, status } : l))
        );
      }
    } catch (e) {
      console.error('Error updating status:', e);
    }
  };

  const handleDeleteLead = async (id: string) => {
    try {
      const res = await fetch(`/api/leads/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setLeads((prev) => prev.filter((l) => l.id !== id));
      }
    } catch (e) {
      console.error('Error deleting lead:', e);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased selection:bg-amber-500 selection:text-white">
      {/* Header */}
      <Header
        onScrollToForm={handleScrollToForm}
        onOpenSheetGuide={() => setIsSheetGuideOpen(true)}
        onOpenAdminModal={() => setIsAdminModalOpen(true)}
        leadsCount={leads.length}
        showAdmin={showAdmin}
      />

      {/* Hero Section with Product Image top right */}
      <HeroSection onScrollToForm={handleScrollToForm} />

      {/* Customer Photo Section (Customer using product in real life) */}
      <CustomerPhotoSection onScrollToForm={handleScrollToForm} />

      {/* Detailed Features & Specs Highlights */}
      <FeatureHighlights onScrollToForm={handleScrollToForm} />

      {/* Pricing Packages */}
      <PricingOffers
        selectedPackage={selectedQuantity}
        onSelectPackage={handleSelectPackage}
        onScrollToForm={handleScrollToForm}
      />

      {/* Lead Order Form */}
      <OrderForm
        ref={orderFormRef}
        selectedQuantity={selectedQuantity}
        selectedAmount={selectedAmount}
        onSelectQuantity={handleSelectPackage}
        onSubmitLead={handleSubmitLead}
      />

      {/* Footer */}
      <Footer
        onScrollToForm={handleScrollToForm}
        onOpenSheetGuide={() => setIsSheetGuideOpen(true)}
        onOpenAdminModal={() => setIsAdminModalOpen(true)}
        showAdmin={showAdmin}
      />

      {/* Modals */}
      <OrderSuccessModal
        lead={activeLead}
        whatsappUrl={activeWhatsappUrl}
        onClose={() => setActiveLead(null)}
      />

      <GoogleSheetGuideModal
        isOpen={isSheetGuideOpen}
        onClose={() => setIsSheetGuideOpen(false)}
        config={config}
        onSaveConfig={handleSaveConfig}
      />

      <AdminLeadsModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        leads={leads}
        onRefresh={fetchLeads}
        onResync={handleResyncLead}
        onUpdateStatus={handleUpdateStatus}
        onDeleteLead={handleDeleteLead}
      />
    </div>
  );
}
