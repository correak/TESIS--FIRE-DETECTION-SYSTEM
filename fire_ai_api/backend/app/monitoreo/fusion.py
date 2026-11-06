import numpy as np

def _iou(b1: list, b2: list) -> float:
    xi1 = max(b1[0], b2[0])
    yi1 = max(b1[1], b2[1])
    xi2 = min(b1[2], b2[2])
    yi2 = min(b1[3], b2[3])
    inter = max(0, xi2 - xi1) * max(0, yi2 - yi1)
    area1 = (b1[2] - b1[0]) * (b1[3] - b1[1])
    area2 = (b2[2] - b2[0]) * (b2[3] - b2[1])
    union = area1 + area2 - inter
    return inter / union if union > 0 else 0.0

def wbf_fusion(
    boxes_rgb: list, scores_rgb: list,
    boxes_thermal: list, scores_thermal: list,
    classes_rgb: list = [], classes_thermal: list = [], 
    iou_thr: float = 0.5,
    weights: list = [1.0, 1.2]
) -> list[dict]:
    all_boxes   = boxes_rgb + boxes_thermal
    all_scores  = scores_rgb + scores_thermal
    all_weights = [weights[0]] * len(boxes_rgb) + [weights[1]] * len(boxes_thermal)
    all_classes = list(classes_rgb) + list(classes_thermal) 

    if not all_boxes:
        return []

    order       = np.argsort(all_scores)[::-1]
    all_boxes   = [all_boxes[i]   for i in order]
    all_scores  = [all_scores[i]  for i in order]
    all_weights = [all_weights[i] for i in order]
    all_classes = [all_classes[i] for i in order] if all_classes else []

    fused, used = [], [False] * len(all_boxes)

    for i in range(len(all_boxes)):
        if used[i]:
            continue
        cluster_boxes   = [all_boxes[i]]
        cluster_scores  = [all_scores[i]]
        cluster_weights = [all_weights[i]]
        cluster_classes = [all_classes[i]] if all_classes else [0] 

        for j in range(i + 1, len(all_boxes)):
            if not used[j] and _iou(all_boxes[i], all_boxes[j]) >= iou_thr:
                cluster_boxes.append(all_boxes[j])
                cluster_scores.append(all_scores[j])
                cluster_weights.append(all_weights[j])
                if all_classes:
                    cluster_classes.append(all_classes[j])  
                used[j] = True

        w_sum = sum(cluster_weights)
        x1    = sum(b[0] * w for b, w in zip(cluster_boxes, cluster_weights)) / w_sum
        y1    = sum(b[1] * w for b, w in zip(cluster_boxes, cluster_weights)) / w_sum
        x2    = sum(b[2] * w for b, w in zip(cluster_boxes, cluster_weights)) / w_sum
        y2    = sum(b[3] * w for b, w in zip(cluster_boxes, cluster_weights)) / w_sum
        score = sum(s * w for s, w in zip(cluster_scores, cluster_weights)) / w_sum

        class_id = max(set(cluster_classes), key=cluster_classes.count) 

        fused.append({
            "box":        [int(x1), int(y1), int(x2), int(y2)],
            "confidence": round(score, 3),
            "class_id":   class_id 
        })

    return fused