  const tl = gsap.timeline({ paused: true });
  const rise = (s, t, d = 0.34) => tl.fromTo(s, t < 0.06 ? { yPercent: 40, opacity: 0.5 } : { yPercent: 108, opacity: 0 }, { yPercent: 0, opacity: 1, duration: d, ease: "expo.out" }, t);
  const bin = (s, t, d = 0.17) => tl.fromTo(s, t < 0.06 ? { opacity: 0.5, filter: "blur(4px)" } : { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: d, ease: "power2.out" }, t);
  const draw = (s, t, d = 0.4, ease = "power2.inOut") => {
    document.querySelectorAll(s).forEach((p) => {
      const L = Math.ceil(p.getTotalLength());
      tl.fromTo(p, { strokeDasharray: L, strokeDashoffset: t < 0.06 ? L * 0.6 : L }, { strokeDashoffset: 0, duration: d, ease }, t);
    });
  };
