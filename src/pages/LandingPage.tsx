import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin, ShieldCheck, Truck } from 'lucide-react';
import { useAuth, getDashboardPathForRole } from '../contexts/AuthContext';
import { useReliefData } from '../contexts/ReliefDataContext';
import { DisasterMap } from '../components/DisasterMap';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ReportStatus } from '../types/domain';

export const LandingPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const { reports } = useReliefData();
  const navigate = useNavigate();

  const verifiedStats = useMemo(() => {
    const verified = reports.filter(
      (r) => r.status === ReportStatus.VERIFIED && !r.isDuplicateOf
    );
    const resolved = reports.filter((r) => r.status === ReportStatus.RESOLVED);
    const totalAffected = verified.reduce((acc, r) => acc + r.affectedPeople, 0);
    return {
      verifiedCount: verified.length,
      resolvedCount: resolved.length,
      totalAffected,
    };
  }, [reports]);

  const primaryCtaPath = firebaseUser && profile ? getDashboardPathForRole(profile.role) : '/login';
  const primaryCtaLabel = firebaseUser && profile ? 'Open Console' : 'Sign In';

  return (
    <div className="min-h-screen bg-[#08111F] text-slate-100">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#08111F]/95 backdrop-blur border-b border-[#192944]">
        <div className="max-w-[1280px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="text-xl font-extrabold font-display tracking-tight text-white whitespace-nowrap shrink-0"
          >
            ReliefGrid
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#operations" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Operations
            </a>
            <a href="#live-map" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Live Map
            </a>
            <a href="#workflow" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <Link to="/register" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Register
            </Link>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={primaryCtaPath}
              className="px-4 py-2 rounded-lg bg-white text-[#08111F] text-xs font-semibold hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              {primaryCtaLabel}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-[1280px] mx-auto px-6 pt-12 pb-16">
        <div className="grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-semibold tracking-wide text-red-400 mb-3">
                Emergency Logistics &amp; Need Verification System
              </p>
              <h1
                className="font-display font-extrabold text-white tracking-tight leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Coordinate disaster relief without blind spots or duplication.
              </h1>
              <p className="mt-5 text-base text-slate-300 leading-relaxed max-w-xl">
                ReliefGrid unifies citizen emergency reporting, AI-assisted duplicate verification,
                live GIS need mapping, and atomic NGO stock allocation into one operational
                platform built to work even offline.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate(firebaseUser ? '/report' : '/register')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-red-700 hover:bg-red-600 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {firebaseUser ? 'Submit Emergency Report' : 'Create Account'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#live-map"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#263C5E] bg-[#0F1D32] hover:bg-[#162844] text-slate-100 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <MapPin className="w-4 h-4 text-slate-300" />
                View Verified Map
              </a>
              <PWAInstallButton variant="light" />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] rounded-xl overflow-hidden border border-[#1E3150] bg-[#0F1D32] relative">
              <img
                src="/src/assets/images/hero_relief_command_1797213372759.jpg"
                alt="Regional disaster emergency operations center coordinating response maps"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent p-6">
                <p className="text-xs text-slate-200 font-medium">
                  Centralized Command · Verified Needs · Atomic Dispatch
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Live Verified Metrics Strip */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6">
          <div>
            <p className="text-xs font-medium text-slate-400">Confirmed Active Incidents</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
              {verifiedStats.verifiedCount}
            </p>
          </div>
          <div className="sm:border-l sm:border-[#1E3150] sm:pl-6">
            <p className="text-xs font-medium text-slate-400">Verified Affected Population</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
              {verifiedStats.totalAffected.toLocaleString()}
            </p>
          </div>
          <div className="sm:border-l sm:border-[#1E3150] sm:pl-6">
            <p className="text-xs font-medium text-slate-400">Resolved Relief Operations</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-400">
              {verifiedStats.resolvedCount}
            </p>
          </div>
        </div>
      </section>

      {/* Operations & Field Logistics */}
      <section id="operations" className="border-t border-[#192944] bg-[#0B1628] py-16">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold font-display text-white">
              Structured Coordination From Intake to Last-Mile Delivery
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              Every field report, supply crate, and volunteer task follows a verifiable chain of
              custody so underserved villages receive priority assistance.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <div className="border border-[#1E3150] rounded-xl overflow-hidden bg-[#0F1D32]">
              <div className="aspect-[4/3] bg-[#091322] overflow-hidden">
                <img
                  src="/src/assets/images/field_logistics_supply_1797213373069.jpg"
                  alt="Organized humanitarian relief supply depot with drinking water and medical kits"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6">
                <h3 className="text-lg font-bold text-white">
                  01. Verified Inventory &amp; Atomic Allocation
                </h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  NGOs and government depots register live stock with expiry dates and coordinates.
                  The allocation engine matches verified unmet demand to the nearest valid supply
                  and locks stock atomically upon administrator approval.
                </p>
              </div>
            </div>

            <div className="border border-[#1E3150] rounded-xl overflow-hidden bg-[#0F1D32]">
              <div className="aspect-[4/3] bg-[#091322] overflow-hidden">
                <img
                  src="/src/assets/images/volunteer_field_response_1797213371129.jpg"
                  alt="Emergency relief volunteers coordinating logistics in the field"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6">
                <h3 className="text-lg font-bold text-white">
                  02. Offline-Ready Field Reporting &amp; Dispatch
                </h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  Citizens and field volunteers capture GPS-tagged emergency reports even without
                  cellular data. IndexedDB preserves drafts across restarts and automatically syncs
                  without duplicates once connectivity returns.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Overview */}
      <section id="workflow" className="border-t border-[#192944] bg-[#08111F] py-16">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6">
              <ShieldCheck className="w-6 h-6 text-slate-200 mb-4" />
              <h3 className="text-base font-bold text-white">Human-in-the-Loop AI Verification</h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Gemini analyzes incoming reports against nearby incidents to flag duplicates,
                conflicts, and missing details while leaving final approval strictly to authorized
                administrators.
              </p>
            </div>
            <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6">
              <MapPin className="w-6 h-6 text-red-400 mb-4" />
              <h3 className="text-base font-bold text-white">Severity &amp; Gap Mapping</h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Interactive OpenStreetMap layers separate confirmed needs from unverified reports
                and highlight underserved locations with zero allocated relief.
              </p>
            </div>
            <div className="bg-[#0F1D32] border border-[#1E3150] rounded-xl p-6">
              <Truck className="w-6 h-6 text-emerald-400 mb-4" />
              <h3 className="text-base font-bold text-white">Volunteer Mission Tracking</h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Verified volunteers accept assigned dispatches, update transit progress, and
                confirm delivered quantities directly against village requirements.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Public Live Verified Map */}
      <section id="live-map" className="border-t border-[#192944] bg-[#0B1628] py-16">
        <div className="max-w-[1280px] mx-auto px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-bold font-display text-white">
                Public Verified Disaster Needs Map
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                Displays confirmed incidents and resolved locations stored in Firestore.
              </p>
            </div>
            <Link
              to="/login"
              className="text-sm font-semibold text-white hover:underline whitespace-nowrap"
            >
              Sign in for full operational filters
            </Link>
          </div>
          <DisasterMap reports={reports} heightClass="h-[460px]" />
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#192944] bg-[#060D19] py-8">
        <div className="max-w-[1280px] mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <span className="font-semibold text-slate-200">
            ReliefGrid · Disaster Relief Resource Coordination &amp; Need Mapping Platform
          </span>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-white">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-white">
              Register
            </Link>
            <Link to="/forgot-password" className="hover:text-white">
              Reset Password
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
