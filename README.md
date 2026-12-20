# Singlet Ray Tracer

[Open the interactive ray tracer](https://richard-2718.github.io/singlet-ray-tracer/) or download the repository and open `docs/index.html` locally.

How much does a simple lens blur a point? Set the object height to 12 mm, the stop diameter to 18 mm and the wavelength to 546.1 nm. With 1,024 pupil samples, the spot has an RMS radius of **397.99 µm** at the paraxial image plane. Move the sensor **3.836 mm toward the lens** and the radius falls to **111.08 µm**.

Keep the sensor fixed and switch between 486.1 and 656.3 nm to see chromatic defocus. Then set the object height to zero and compare the best-focus spots at 4 and 20 mm aperture diameters to isolate spherical aberration.

## Optical model

The example uses a synthetic biconvex N-BK7 lens in air. Light travels along the positive z axis. Distances are in millimetres.

| Element | Axial position | Geometry |
| --- | ---: | --- |
| Object point | −144 | Height 0–20 |
| Aperture stop | −3 | Diameter 4–20 |
| Front vertex | 0 | Radius +48 |
| Rear vertex | 6 | Radius −48 |
| Sensor | 73.8944 + offset | Offset −8 to +4 |

Both surfaces have a clear diameter of 25 mm. The sensor reference is the finite-conjugate paraxial image plane at 546.1 nm. The three-term Sellmeier equation uses coefficients from the [SCHOTT N-BK7 data sheet](https://media.schott.com/api/public/content/41e799d0bf874807a0bb8e702fbb75b5).

1. Divide the stop into equal-area annuli and sample 16 staggered azimuths per annulus. Each sample has equal weight. The 11 rays in the side view form a separate meridional section.
2. Intersect each ray with the two spherical caps and apply vector Snell refraction at both interfaces.
3. Express each spot coordinate relative to the centroid. After the rear surface the centered coordinates vary linearly with sensor offset $d$, so $p_i(d) = p_i(0) + d v_i$. The plotted RMS radius is the square root of the mean squared distance to the centroid. Its minimum occurs at

$$
d_\mathrm{best}=-\frac{\sum_i p_i(0)\cdot v_i}{\sum_i v_i\cdot v_i}.
$$

Best focus applies to the selected field point and wavelength. This geometric model excludes diffraction, coatings, manufacturing tolerances and radiometric weighting. An increasingly small aperture can improve the geometric spot while diffraction limits real image quality.

## Verification

Run `node test.cjs` with Node.js 18 or later. The tests check the refractive index against four catalog values, verify Snell’s law and the surface intersections, and compare the plotted RMS with the spot coordinates across 81 configurations. Increasing the reference example from 1,024 to 4,096 samples changes the best RMS radius by less than 0.01 µm.
