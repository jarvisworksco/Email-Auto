"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Users, Send, GitBranch, MessageSquare,
  Settings, Zap, BarChart3,
} from "lucide-react";

const navItems = [
  { href: "/", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/leads", icon: Users, label: "Leads" },
  { href: "/campaigns", icon: Send, label: "Campaigns" },
  { href: "/sequences", icon: GitBranch, label: "Sequences" },
  { href: "/replies", icon: MessageSquare, label: "Replies" },
  { href: "/analytics", icon: BarChart3, label: "Analytics" },
];

const toolsItems = [
  { href: "/settings", icon: Settings, label: "Settings" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <Zap size={18} color="#6366f1" />
        Email<span>Auto</span>
      </div>

      <nav className="sidebar-nav">
        <span className="nav-section-label">Main</span>
        {navItems.map(({ href, icon: Icon, label }) => (
          <Link
            key={href}
            href={href}
            className={`nav-item ${pathname === href ? "active" : ""}`}
          >
            <Icon />
            <span>{label}</span>
          </Link>
        ))}

        <span className="nav-section-label">System</span>
        {toolsItems.map(({ href, icon: Icon, label }) => (
          <Link
            key={href}
            href={href}
            className={`nav-item ${pathname === href ? "active" : ""}`}
          >
            <Icon />
            <span>{label}</span>
          </Link>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div style={{ padding: "8px 12px", fontSize: "12px", color: "var(--text-3)" }}>
          v0.1.0 — Local build
        </div>
      </div>
    </aside>
  );
}