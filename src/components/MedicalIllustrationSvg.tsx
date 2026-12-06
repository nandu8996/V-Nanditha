export function RadiusExpansionGraphic() {
  return (
    <svg
      viewBox="0 0 320 140"
      className="w-full h-36 bg-neutral-50 border border-neutral-200 rounded-lg"
      role="img"
      aria-label="Automatic radius expansion from 5 km to 10 km to 20 km"
    >
      <circle cx="160" cy="70" r="58" fill="#FEF2F2" stroke="#FECACA" strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx="160" cy="70" r="39" fill="#FEE2E2" stroke="#FCA5A5" strokeWidth="1.5" />
      <circle cx="160" cy="70" r="20" fill="#DC2626" fillOpacity="0.16" stroke="#DC2626" strokeWidth="2" />
      <path
        d="M160 58c-.35 0-.68.2-.85.5-1.45 2.55-4.5 6.55-4.5 9.5a5.35 5.35 0 0 0 10.7 0c0-2.95-3.05-6.95-4.5-9.5a.98.98 0 0 0-.85-.5Z"
        fill="#DC2626"
      />
      <text x="160" y="99" textAnchor="middle" fill="#991B1B" fontSize="10" fontWeight="700">
        5 km
      </text>
      <text x="210" y="54" fill="#991B1B" fontSize="10" fontWeight="600">
        10 km
      </text>
      <text x="228" y="34" fill="#6B7280" fontSize="10" fontWeight="600">
        20 km
      </text>
    </svg>
  );
}

export function MedicalCrossHeroFallback() {
  return (
    <div className="w-full h-full min-h-[280px] bg-gradient-to-br from-neutral-100 via-white to-red-50 flex flex-col items-center justify-center p-8 text-center">
      <svg viewBox="0 0 64 64" className="w-16 h-16 text-red-600 mb-3" fill="currentColor" aria-hidden="true">
        <path d="M32 6c-1.1 0-2.1.6-2.6 1.5C24.9 15.2 15 27.6 15 37a17 17 0 1 0 34 0c0-9.4-9.9-21.8-14.4-29.5A3 3 0 0 0 32 6Zm2.5 27.5H40a2 2 0 0 1 0 4h-5.5V43a2 2 0 0 1-4 0v-5.5H25a2 2 0 0 1 0-4h5.5V28a2 2 0 0 1 4 0v5.5Z" />
      </svg>
      <p className="text-sm font-semibold text-neutral-800">Voluntary Blood Donor Care</p>
      <p className="text-xs text-neutral-500 mt-1">Safe, verified hospital donor coordination</p>
    </div>
  );
}
