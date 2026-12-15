import React from 'react';
import { ArrowUpRight, LifeBuoy, MessageSquareText } from 'lucide-react';

interface AuthShellProps {
  title: string;
  subtitle: React.ReactNode;
  children: React.ReactNode;
}

export const AuthShell: React.FC<AuthShellProps> = ({ title, subtitle, children }) => (
  <div className="auth-page min-h-screen bg-[#fffefa] lg:grid lg:grid-cols-2">
    <aside className="auth-story relative flex min-h-[190px] flex-col justify-between overflow-hidden px-6 py-6 text-[#28251f] sm:px-9 sm:py-8 lg:min-h-screen lg:px-12 lg:py-10 xl:px-16">
      <div className="relative z-10 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#a84f36] text-white">
          <LifeBuoy className="h-5 w-5" strokeWidth={1.8} />
        </div>
        <div>
          <span className="block text-[15px] font-semibold tracking-[-0.03em]">HelpDesk</span>
          <span className="block text-xs text-[#777168]">Internal service portal</span>
        </div>
      </div>

      <div className="relative z-10 my-6 max-w-[520px] lg:my-auto lg:ml-[clamp(2rem,8vw,9rem)] lg:py-16">
        <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#a84f36] lg:mb-5 lg:text-xs">A clearer way to get help</p>
        <h2 className="max-w-[490px] font-serif text-[34px] leading-[1.08] tracking-[-0.04em] sm:text-4xl lg:text-5xl xl:text-[58px]">
          Good work moves when support does.
        </h2>
        <p className="mt-3 max-w-md text-sm leading-6 text-[#6d675e] lg:mt-5 lg:text-[15px] lg:leading-7">
          One place to raise a request, follow its progress, and work with the people who can resolve it.
        </p>

        <div className="mt-5 max-w-[460px] border-y border-[#d9d2c6] py-4 lg:mt-8 lg:py-5">
          <div className="flex items-start gap-4">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#d9d2c6] text-[#a84f36]">
              <MessageSquareText className="h-4 w-4" strokeWidth={1.7} />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium">Your requests, in one view</span>
                <ArrowUpRight className="h-4 w-4 text-[#a84f36]" />
              </div>
              <p className="mt-1.5 text-sm leading-6 text-[#777168]">
                See updates, due dates, and replies without chasing them across inboxes.
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 pl-[52px] text-xs text-[#777168] lg:mt-5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#71866d]" />
            Requests are routed to the right team
          </div>
        </div>
      </div>

      <div className="relative z-10 hidden items-center justify-between text-xs text-[#777168] lg:flex">
        <span>HelpDesk System</span>
        <span>Support, made straightforward</span>
      </div>
    </aside>

    <main className="flex min-h-[calc(100vh-190px)] items-center justify-center bg-[#fffefa] px-6 py-10 sm:px-10 lg:min-h-screen lg:justify-start lg:pl-[clamp(2rem,7vw,7rem)] lg:pr-10 xl:pl-[8vw]">
      <div className="w-full max-w-[400px] py-2 lg:py-8">
        <div className="mb-5 flex items-center gap-2 text-[10px] text-[#898278] lg:mb-7 lg:text-xs">
          <span className="h-px w-7 bg-[#c9c0b3]" />
          EMPLOYEE ACCESS
        </div>
        <div className="space-y-2">
          <h1 className="font-serif text-[34px] leading-tight tracking-[-0.035em] text-[#28251f]">{title}</h1>
          <p className="text-sm leading-6 text-[#777168]">{subtitle}</p>
        </div>
        <div className="mt-6 space-y-4 lg:mt-7 lg:space-y-5">{children}</div>
        <p className="mt-7 text-center text-[11px] leading-5 text-[#9a9388] lg:mt-9">
          By continuing, you agree to use this portal in line with your organization's policies.
        </p>
      </div>
    </main>
  </div>
);
