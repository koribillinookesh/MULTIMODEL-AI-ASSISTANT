from PIL import Image

def get_image_info(path):
    with Image.open(path) as image:
        return {"format": image.format, "size": image.size, "mode": image.mode}
