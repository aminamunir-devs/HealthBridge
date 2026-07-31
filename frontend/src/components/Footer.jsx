

export default function Footer() {
  return (
    <footer className="bg-white border-t border-gray-200 py-6 mt-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-gray-500">
        <div>
          <p>© 2026 HealthBridge Hospital System. All rights reserved.</p>
        </div>

        <div className="flex gap-6">
          <a href="#" className="hover:text-gray-700 transition">
            Privacy Policy
          </a>

          <a href="#" className="hover:text-gray-700 transition">
            Terms of Service
          </a>

          <a href="#" className="hover:text-gray-700 transition">
            Help & Support
          </a>
        </div>
      </div>
    </footer>
  );
}