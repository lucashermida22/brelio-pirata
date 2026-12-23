import cv2,numpy as np
D='/home/claude/fondo-repo/animations/titanes/assets/'
L=['muro','losa','teja','yeso','adoquin','campo','madera']
r=[np.vstack([cv2.resize(cv2.imread(D+f'esc-{k}-{s}.webp'),(480,480)) for s in 'cn']) for k in L]+[np.vstack([cv2.resize(cv2.imread(D+'esc-ruido.webp'),(480,480))]*2)]
cv2.imwrite('/home/claude/tmpf/tx.jpg',np.vstack([np.hstack(r[:4]),np.hstack(r[4:])]))
