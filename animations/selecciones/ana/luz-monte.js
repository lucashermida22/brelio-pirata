// Lo escribe tools/ana_luz.py: medido en la foto HDR «table_mountain_1_puresky» de Poly Haven (CC0). SOL: luz directa del sol. TOPE: valor máximo de la cúpula.
// ARM: luz del cielo y del suelo según hacia dónde mira la superficie (nueve armónicos esféricos, ya convolucionados)
export const SOL = [2.5967, 2.3204, 1.5011], TOPE = 3.0, CENIT = [0.3210, 0.3644, 0.4854];
export const ARM = [[1.0617, 1.1248, 1.1779], [0.1043, 0.1755, 0.4008], [0.1454, 0.1269, 0.0689], [-0.2628, -0.2680, -0.2516], [-0.0689, -0.0716, -0.0731], [0.0467, 0.0420, 0.0257], [-0.0480, -0.0393, -0.0201], [-0.0593, -0.0571, -0.0458], [0.0724, 0.0836, 0.0883]];
