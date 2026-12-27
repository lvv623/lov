"""Die Hauptperson aus der Gruppe lösen (Segment Anything, ONNX aus den rembg-Releases)

python3 person.py merkmale <Ordner> i n   f/ -> emb/  jedes 8. Bild
python3 person.py verfolgen <Ordner>      emb/ -> s/ Hauptperson, nb/ Kopf des Nachbarn dahinter
"""
import os
import sys

import cv2
import numpy as np
import onnxruntime as ort

modus, A = sys.argv[1:3]
N = 685
K = sorted({*range(1, N + 1, 8), N})
if modus == "merkmale":
    i0, n = int(sys.argv[3]), int(sys.argv[4])
    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    e = ort.InferenceSession(f"{A}/sam/encoder.onnx", o)
    for i in K[i0::n]:
        if os.path.exists(f"{A}/emb/{i:04d}.npy"):
            continue
        x = (cv2.imread(f"{A}/f/{i:04d}.png")[:, :, ::-1] - np.array([123.675, 116.28, 103.53])) / np.array([58.395, 57.12, 57.375])
        x = np.pad(x, ((0, 0), (0, 1024 - x.shape[1]), (0, 0))).astype(np.float32).transpose(2, 0, 1)[None]
        np.save(f"{A}/emb/{i:04d}.npy", e.run(None, {"x": x})[0].astype(np.float16))
else:
    d = ort.InferenceSession(f"{A}/sam/decoder.onnx")
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    X, Y = np.meshgrid(np.arange(576, dtype=np.float32), np.arange(1024, dtype=np.float32))
    grau = lambda i: cv2.cvtColor(cv2.imread(f"{A}/f/{i:04d}.png"), cv2.COLOR_BGR2GRAY)

    def frage(i, plus, minus, kasten, vor=None):
        P = np.array([[*plus, *minus, kasten[:2], kasten[2:]]], np.float32)
        L = np.array([[1] * len(plus) + [0] * len(minus) + [2, 3]], np.float32)
        q = d.run(None, dict(image_embeddings=np.load(f"{A}/emb/{i:04d}.npy").astype(np.float32), point_coords=P, point_labels=L, mask_input=np.zeros((1, 1, 256, 256), np.float32) if vor is None else vor, has_mask_input=np.array([0 if vor is None else 1], np.float32), orig_im_size=np.array([1024, 576], np.float32)))
        # die fertige Maske des Exports ist auf Querformat festgelegt, deshalb die Rohmaske selbst vergrößern
        return cv2.resize(q[2][0, 0], (1024, 1024), interpolation=cv2.INTER_CUBIC)[:, :576], float(q[1][0, 0])

    def zieh(m, a, b):
        """Maske von Bild a nach Bild b mitziehen"""
        f = dis.calc(grau(b), grau(a), None)
        return cv2.remap(m, X + f[..., 0], Y + f[..., 1], cv2.INTER_LINEAR)

    def punkte(m, n):
        """n Punkte tief im Inneren, möglichst weit verteilt"""
        d_, P = cv2.distanceTransform((np.pad(m, 1) > 0.5).astype(np.uint8), cv2.DIST_L2, 5)[1:-1, 1:-1], []
        for _ in range(n):
            y, x = np.unravel_index(d_.argmax(), d_.shape)
            if d_[y, x] < 4:
                break
            P.append([x, y])
            cv2.circle(d_, (int(x), int(y)), int(d_[y, x] * 1.3) + 6, 0, -1)
        return P

    def gut(m, V):
        """nur der zusammenhängende Fleck, der zur bisherigen Maske gehört"""
        n, L, _, _ = cv2.connectedComponentsWithStats((m > 0).astype(np.uint8))
        z = np.bincount(L[V > 0.5], minlength=n)
        z[0] = 0
        return (L == z.argmax()).astype(np.float32)

    def folge(M, V, b, plus, minus, rand):
        y, x = np.where(V > 0.5)
        r, q_ = rand * (x.max() - x.min()), rand * (y.max() - y.min())
        q, g = frage(b, plus, minus, [max(0, x.min() - r), max(0, y.min() - q_), min(575, x.max() + r), min(1023, y.max() + q_)])
        q = gut(q, V)
        iou = (q * V).sum() / np.maximum(q, V > 0.5).sum()
        return (q if iou > 0.6 else (V > 0.5).astype(np.float32)), f"{g:.2f} {iou:.2f}" + ("" if iou > 0.75 else " <<<")

    # Kopf des Nachbarn dahinter und die Hauptperson, jeweils der eine als Gegenprobe für den anderen
    st = np.zeros((1024, 576), np.float32)
    cv2.circle(st, (200, 498), 12, 1, -1)
    P, _ = frage(1, [[201, 500]], [[275, 466], [198, 560]], [180, 475, 222, 525])
    P = gut(P, st)
    M, _ = frage(1, [[275, 466], [282, 540], [240, 640]], [[198, 505], [470, 480], [480, 650], [392, 565]], [205, 440, 330, 830])
    M = (M > 0).astype(np.float32)
    for a, b in zip([1, *K], K):
        if not os.path.exists(f"{A}/emb/{b:04d}.npy"):
            break
        if b > 1:
            V, W = zieh(M, a, b), zieh(P, a, b)
            R = cv2.imread(f"{A}/m/{b:04d}.png", 0) / 255.0
            y, x = np.where(V > 0.5)
            fern = ((R > 0.6) & (cv2.dilate(V, np.ones((25, 25))) < 0.5)).astype(np.float32)
            fern[:, : int(x.max())] = 0
            P, p1 = folge(P, W, b, punkte(W, 2), punkte(V, 3), 0.12)
            y2, x2 = np.where(P > 0.5)
            hk = y2.max() - y2.min()
            M, p2 = folge(M, V, b, punkte(V * (Y < y.min() + 0.45 * (y.max() - y.min())), 3) + punkte(V * (Y > y.min() + 0.5 * (y.max() - y.min())), 2), punkte(P, 2) + [[x2.mean() - 0.1 * hk, y2.max() + 0.7 * hk]] + punkte(fern, 3), 0.07)
            print(b, p1, "|", p2)
        cv2.imwrite(f"{A}/nb/{b:04d}.png", (P * 255).astype(np.uint8))
        cv2.imwrite(f"{A}/s/{b:04d}.png", (M * 255).astype(np.uint8))
