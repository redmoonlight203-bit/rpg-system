import type { NextConfig } from "next";

const artePublicado = "https://raw.githubusercontent.com/redmoonlight203-bit/rpg-system/5a6ced4f25743c6dfc40c4ed402912db2e35b8e5/public";

const nextConfig: NextConfig = {
  async redirects() {
    // Las fichas y combates guardados conservan sus rutas aunque falten los archivos en el despliegue.
    return ["/arte/kara-kuro/:archivo*", "/vfx/contencion/:archivo*"].map(source => ({
      source,
      destination: `${artePublicado}${source}`,
      permanent: false,
    }));
  },
};

export default nextConfig;
