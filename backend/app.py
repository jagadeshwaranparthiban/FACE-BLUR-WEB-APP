from flask import Flask, request, jsonify, send_file, Response
import os
import io
import numpy as np
import cv2
from blur import blur_faces, blur_video, blur_frame_realtime
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

UPLOAD_FOLDER = "uploads"
OUTPUT_FOLDER = "output"

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUTPUT_FOLDER, exist_ok=True)

@app.route("/blur", methods=["POST"])
def blur_image():
    file = request.files["image"]
    intensity = int(request.form.get("intensity", 51))

    input_path = os.path.join(UPLOAD_FOLDER, file.filename)
    output_path = os.path.join(OUTPUT_FOLDER, "blurred_" + file.filename)

    file.save(input_path)
    blur_faces(input_path, output_path, intensity)

    return send_file(output_path, mimetype='image/jpeg')

@app.route("/blur/video", methods=["POST"])
def blur_video_api():
    file = request.files["video"]
    intensity = int(request.form.get("intensity", 51))

    input_path = os.path.join(UPLOAD_FOLDER, file.filename)
    output_path = os.path.join(OUTPUT_FOLDER, "blurred_" + file.filename)

    file.save(input_path)
    blur_video(input_path, output_path, intensity)

    return send_file(output_path, mimetype='video/mp4', as_attachment=False)



@app.route("/blur/realtime", methods=["POST"])
def blur_realtime():
    intensity = int(request.args.get("intensity", 51))
    file_bytes = np.frombuffer(request.data, dtype=np.uint8)
    frame = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
    
    if frame is None:
        return jsonify({"error": "Invalid frame"}), 400
    result = blur_frame_realtime(frame, intensity)
    _, buf = cv2.imencode(".jpg", result, [cv2.IMWRITE_JPEG_QUALITY, 80])
    return Response(buf.tobytes(), mimetype="image/jpeg")

if __name__ == "__main__":
    app.run(debug=True)