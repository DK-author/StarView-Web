# -*- coding: utf-8 -*-

# ================================================================
# БЛОК 1: Решение проблемы с путями к плагинам Qt
# ================================================================
import os
import sys

def fix_qt_plugin_path():
    try:
        import PyQt5
        pyqt_path = os.path.dirname(PyQt5.__file__)
        for root, dirs, files in os.walk(pyqt_path):
            if 'platforms' in dirs:
                plugin_path = os.path.abspath(os.path.join(root, '..'))
                if os.path.exists(os.path.join(plugin_path, 'platforms')):
                    os.environ['QT_QPA_PLATFORM_PLUGIN_PATH'] = plugin_path
                    return True
        import site
        for site_dir in site.getsitepackages():
            test_path = os.path.join(site_dir, 'PyQt5', 'Qt5', 'plugins')
            if os.path.exists(test_path) and os.path.exists(os.path.join(test_path, 'platforms')):
                os.environ['QT_QPA_PLATFORM_PLUGIN_PATH'] = test_path
                return True
        return False
    except:
        return False
fix_qt_plugin_path()

# ================================================================
# БЛОК 2: Импорты и базовые данные
# ================================================================
import glob
import shutil
import numpy as np
from PyQt5 import QtCore, sip
from PyQt5.QtWidgets import *
from PyQt5.QtCore import Qt, QTimer, QPoint, QPointF, QRect
from PyQt5.QtGui import QKeySequence, QPainter, QPen, QBrush, QColor, QImage, QFont, QPixmap, QIcon
from PyQt5.QtOpenGL import QGLWidget, QGLFormat
from OpenGL.GL import *
from OpenGL.GLU import *
from AFMReader.spm import load_spm
from PyQt5.QtGui import QIcon

# Словарь языков
LANGUAGES = {
    "ru": {
        "window_title": "StarBioCellView",
        "tab_file": "Файл", "tab_view": "Вид", "tab_tools": "Инструменты", "tab_settings": "Настройки",
        "btn_open": " Открыть", "btn_exit": " Выход", "btn_reset": " Сброс вида", "btn_screenshot": " Скриншот",
        "btn_cut": " Разрез", "btn_reset_cut": " Сброс разреза", "btn_roughness": " Шероховатость",
        "btn_color": " Настройка цвета", "btn_settings": " Настройки",
        "dock_2d": "2D вид", "dock_files": "Файлы",
        "status_ready": "Готов к работе. База данных: {}",
        "status_loaded": "Загружено: {}",
        "status_cut_mode": "Режим разреза: кликните на 2D для точки A",
        "status_cut_done": "Разрез выполнен. Кликните на одну из половинок, чтобы скрыть/показать её",
        "status_cut_reset": "Разрез сброшен",
        "status_roughness_mode": "Режим Ra/Rq: выделите область на 2D",
        "status_roughness_off": "Режим Ra/Rq отключён",
        "status_cut_off": "Режим разреза отключён",
        "status_reset_view": "Вид сброшен",
        "status_screenshot": "Сохранено: {}",
        "error_no_file": "Сначала загрузите файл",
        "error_copy": "Не удалось скопировать файл: {}",
        "error_load": "Не удалось загрузить файл",
        "error_load_detail": "Ошибка загрузки: {}",
        "file_dialog_title": "Выберите файл АСМ",
        "file_dialog_filter": "SPM файлы (*.spm);;Все файлы (*.*)",
        "screenshot_dialog_title": "Сохранить изображение",
        "screenshot_filter": "PNG (*.png)",
        "folder_dialog_title": "Выберите папку с файлами .spm",
        "color_dialog_title": "Настройка цвета",
        "settings_dialog_title": "Настройки",
        "lang_group": "Язык / Language / Мова",
        "theme_group": "Тема",
        "theme_light": "Светлая", "theme_dark": "Тёмная",
        "btn_auto": "Авто", "btn_reset_color": "Сбросить", "btn_close": "Закрыть",
        "btn_ok": "ОК", "btn_cancel": "Отмена",
        "label_min": "Минимум", "label_max": "Максимум", "label_contrast": "Контраст", "label_offset": "Смещение",
        "label_channel": "Канал: {}",
        "toolbar_geo": "Рельеф:", "toolbar_overlay": "Наложение:", "toolbar_cmap": "Палитра:",
        "file_browser_back": "Назад", "file_browser_folder": "Выбрать папку",
        "file_browser_found": "Найдено файлов: {}, папок: {}",
        "file_browser_folder_tooltip": "Папка: {}",
        "color_cut_hint": "Кликните на одну из половинок, чтобы скрыть/показать её",
        "info_file": "Файл: {}", "info_channel": "Канал: {}", "info_cmap_unit": "Палитра: {} | Ед: {}",
        "no_data": "Нет данных",
        "profile_value": "Значение", "profile_length": "Длина",
        "cut_hint_a": "Режим разреза: кликните для A",
        "cut_hint_b": "Режим разреза: кликните для B",
        "cut_done": "Разрез выполнен",
        "roughness_hint": "Режим Ra/Rq: выделите область",
        "part_hidden1": "Половинка 1 скрыта", "part_shown1": "Половинка 1 показана",
        "part_hidden2": "Половинка 2 скрыта", "part_shown2": "Половинка 2 показана",
    },
    "be": {
        "window_title": "StarBioCellView",
        "tab_file": "Файл", "tab_view": "Выгляд", "tab_tools": "Інструменты", "tab_settings": "Налады",
        "btn_open": " Адкрыць", "btn_exit": " Выхад", "btn_reset": " Скід выгляду", "btn_screenshot": " Здымак",
        "btn_cut": " Разрэз", "btn_reset_cut": " Скід разрэзу", "btn_roughness": " Шурпатасць",
        "btn_color": " Налада колеру", "btn_settings": " Налады",
        "dock_2d": "2D выгляд", "dock_files": "Файлы",
        "status_ready": "Гатовы да працы. База дадзеных: {}",
        "status_loaded": "Загружана: {}",
        "status_cut_mode": "Рэжым разрэзу: клікніце на 2D для кропкі A",
        "status_cut_done": "Разрэз выкананы. Клікніце на адну з паловак, каб схаваць/паказаць яе",
        "status_cut_reset": "Разрэз скінуты",
        "status_roughness_mode": "Рэжым Ra/Rq: вылучыце вобласць на 2D",
        "status_roughness_off": "Рэжым Ra/Rq адключаны",
        "status_cut_off": "Рэжым разрэзу адключаны",
        "status_reset_view": "Выгляд скінуты",
        "status_screenshot": "Захавана: {}",
        "error_no_file": "Спачатку загрузіце файл",
        "error_copy": "Не атрымалася скапіраваць файл: {}",
        "error_load": "Не атрымалася загрузіць файл",
        "error_load_detail": "Памылка загрузкі: {}",
        "file_dialog_title": "Выберыце файл АСМ",
        "file_dialog_filter": "SPM файлы (*.spm);;Усе файлы (*.*)",
        "screenshot_dialog_title": "Захаваць выяву",
        "screenshot_filter": "PNG (*.png)",
        "folder_dialog_title": "Выберыце папку з файламі .spm",
        "color_dialog_title": "Налада колеру",
        "settings_dialog_title": "Налады",
        "lang_group": "Мова / Language / Language",
        "theme_group": "Тэма",
        "theme_light": "Светлая", "theme_dark": "Цёмная",
        "btn_auto": "Аўта", "btn_reset_color": "Скінуць", "btn_close": "Закрыць",
        "btn_ok": "ОК", "btn_cancel": "Адмена",
        "label_min": "Мінімум", "label_max": "Максімум", "label_contrast": "Кантраст", "label_offset": "Зрух",
        "label_channel": "Канал: {}",
        "toolbar_geo": "Рэльеф:", "toolbar_overlay": "Наклад:", "toolbar_cmap": "Палітра:",
        "file_browser_back": "Назад", "file_browser_folder": "Выбраць папку",
        "file_browser_found": "Знойдзена файлаў: {}, тэчак: {}",
        "file_browser_folder_tooltip": "Тэчка: {}",
        "color_cut_hint": "Клікніце на адну з паловак, каб схаваць/паказаць яе",
        "info_file": "Файл: {}", "info_channel": "Канал: {}", "info_cmap_unit": "Палітра: {} | Адз: {}",
        "no_data": "Няма даных",
        "profile_value": "Значэнне", "profile_length": "Даўжыня",
        "cut_hint_a": "Рэжым разрэзу: клікніце для A",
        "cut_hint_b": "Рэжым разрэзу: клікніце для B",
        "cut_done": "Разрэз выкананы",
        "roughness_hint": "Рэжым Ra/Rq: вылучыце вобласць",
        "part_hidden1": "Палова 1 схавана", "part_shown1": "Палова 1 паказана",
        "part_hidden2": "Палова 2 схавана", "part_shown2": "Палова 2 паказана",
    },
    "en": {
        "window_title": "StarBioCellView",
        "tab_file": "File", "tab_view": "View", "tab_tools": "Tools", "tab_settings": "Settings",
        "btn_open": " Open", "btn_exit": " Exit", "btn_reset": " Reset view", "btn_screenshot": " Screenshot",
        "btn_cut": " Cut", "btn_reset_cut": " Reset cut", "btn_roughness": " Roughness",
        "btn_color": " Color settings", "btn_settings": " Settings",
        "dock_2d": "2D view", "dock_files": "Files",
        "status_ready": "Ready. Database: {}",
        "status_loaded": "Loaded: {}",
        "status_cut_mode": "Cut mode: click on 2D for point A",
        "status_cut_done": "Cut performed. Click on one of the halves to hide/show it",
        "status_cut_reset": "Cut reset",
        "status_roughness_mode": "Ra/Rq mode: select area on 2D",
        "status_roughness_off": "Ra/Rq mode off",
        "status_cut_off": "Cut mode off",
        "status_reset_view": "View reset",
        "status_screenshot": "Saved: {}",
        "error_no_file": "Load a file first",
        "error_copy": "Failed to copy file: {}",
        "error_load": "Failed to load file",
        "error_load_detail": "Load error: {}",
        "file_dialog_title": "Select AFM file",
        "file_dialog_filter": "SPM files (*.spm);;All files (*.*)",
        "screenshot_dialog_title": "Save image",
        "screenshot_filter": "PNG (*.png)",
        "folder_dialog_title": "Select folder with .spm files",
        "color_dialog_title": "Color settings",
        "settings_dialog_title": "Settings",
        "lang_group": "Language",
        "theme_group": "Theme",
        "theme_light": "Light", "theme_dark": "Dark",
        "btn_auto": "Auto", "btn_reset_color": "Reset", "btn_close": "Close",
        "btn_ok": "OK", "btn_cancel": "Cancel",
        "label_min": "Minimum", "label_max": "Maximum", "label_contrast": "Contrast", "label_offset": "Offset",
        "label_channel": "Channel: {}",
        "toolbar_geo": "Topography:", "toolbar_overlay": "Overlay:", "toolbar_cmap": "Colormap:",
        "file_browser_back": "Back", "file_browser_folder": "Select folder",
        "file_browser_found": "Found files: {}, folders: {}",
        "file_browser_folder_tooltip": "Folder: {}",
        "color_cut_hint": "Click on one of the halves to hide/show it",
        "info_file": "File: {}", "info_channel": "Channel: {}", "info_cmap_unit": "Colormap: {} | Unit: {}",
        "no_data": "No data",
        "profile_value": "Value", "profile_length": "Length",
        "cut_hint_a": "Cut mode: click for A",
        "cut_hint_b": "Cut mode: click for B",
        "cut_done": "Cut performed",
        "roughness_hint": "Ra/Rq mode: select area",
        "part_hidden1": "Half 1 hidden", "part_shown1": "Half 1 shown",
        "part_hidden2": "Half 2 hidden", "part_shown2": "Half 2 shown",
    }
}

# Цветовые карты
COLOR_MAP_NAMES = ['copper', 'gray', 'terrain', 'viridis', 'plasma', 'inferno', 'magma', 'cividis', 'rainbow', 'coolwarm', 'seismic']
def cmap_copper(t): return [0.5 + 0.5*t, 0.3 + 0.7*t, 0.1 + 0.9*t]
def cmap_gray(t): return [0.2 + 0.8*t, 0.2 + 0.8*t, 0.2 + 0.8*t]
def cmap_terrain(t):
    if t < 0.33: return [0.1, 0.4 + 0.6*t, 0.1]
    elif t < 0.66: return [0.3 + 0.3*(t-0.33), 0.5 + 0.3*(t-0.33), 0.1]
    else: return [0.6 + 0.4*(t-0.66), 0.4 + 0.4*(t-0.66), 0.2]
def cmap_viridis(t): return [0.267 + 0.733*t, 0.004 + 0.733*t, 0.329 + 0.671*t]
def cmap_plasma(t): return [0.05 + 0.95*t, 0.0 + 0.7*t, 0.5 + 0.5*t]
def cmap_inferno(t): return [0.0 + 1.0*t, 0.0 + 0.7*t, 0.2 + 0.8*t]
def cmap_magma(t): return [0.0 + 1.0*t, 0.0 + 0.6*t, 0.4 + 0.6*t]
def cmap_cividis(t): return [0.0 + 0.9*t, 0.2 + 0.7*t, 0.4 + 0.6*t]
def cmap_rainbow(t):
    import colorsys
    r,g,b = colorsys.hsv_to_rgb(t, 1.0, 1.0)
    return [r,g,b]
def cmap_coolwarm(t): return [t, 0.5 + 0.5*(1 - 2*abs(t-0.5)), 1 - t]
def cmap_seismic(t):
    if t < 0.5: return [0.0, 2*t, 1.0]
    else: return [1.0, 1.0 - 2*(t-0.5), 0.0]
CMAP_FUNCTIONS = [cmap_copper, cmap_gray, cmap_terrain, cmap_viridis, cmap_plasma,
                  cmap_inferno, cmap_magma, cmap_cividis, cmap_rainbow, cmap_coolwarm, cmap_seismic]

# ================================================================
# БЛОК 3: Класс данных AFM
# ================================================================
class AFMData:
    def __init__(self, filepath=""):
        self.filepath = filepath
        self.filename = os.path.basename(filepath) if filepath else ""
        self.channels = {}
        self.channel_units = {}
        self.channel_info = {}
        self.current_channel = None
        self.channel_names = []
        self.rows = 0
        self.cols = 0
        self.is_loaded = False
    def load_spm(self, path):
        self.filepath = path
        self.filename = os.path.basename(path)
        self.channels = {}
        self.channel_units = {}
        self.channel_info = {}
        channel_names = ['Height', 'Height Sensor', 'Peak Force Error',
                         'DMTModulus', 'LogDMTModulus', 'Adhesion',
                         'Deformation', 'Dissipation']
        for ch in channel_names:
            try:
                data, scaling = load_spm(file_path=path, channel=ch)
                if data is not None and data.size > 0:
                    self.channels[ch] = data
                    self.channel_units[ch] = scaling.get('unit', '')
                    self.channel_info[ch] = scaling
                    if self.rows == 0:
                        self.rows, self.cols = data.shape
            except:
                pass
        if self.channels:
            self.channel_names = list(self.channels.keys())
            self.is_loaded = True
            self.current_channel = self.channel_names[0]
            return True
        return False
    def get_data(self, channel_name=None):
        if channel_name is None:
            channel_name = self.current_channel
        return self.channels.get(channel_name, None)
    def get_unit(self, channel_name=None):
        if channel_name is None:
            channel_name = self.current_channel
        return self.channel_units.get(channel_name, '')
    def set_current_channel(self, channel_name):
        if channel_name in self.channels:
            self.current_channel = channel_name
            return True
        return False

# ================================================================
# БЛОК 4: Настройки цвета
# ================================================================
class ColorSettings:
    def __init__(self):
        self.cmap_index = 0
        self.display_min = None
        self.display_max = None
        self.contrast = 0.0
        self.offset = 0.0
    def set_display_range(self, min_val, max_val):
        self.display_min = min_val
        self.display_max = max_val
        self.contrast = 0.0
        self.offset = 0.0
    def get_color(self, value):
        if self.display_max - self.display_min > 0:
            t = (value - self.display_min) / (self.display_max - self.display_min)
        else:
            t = 0.5
        t = (t - 0.5) * (1 + self.contrast) + 0.5
        t = t + self.offset * 0.5
        t = max(0, min(1, t))
        return CMAP_FUNCTIONS[self.cmap_index](t)
    def reset(self, data_min, data_max):
        self.display_min = data_min
        self.display_max = data_max
        self.contrast = 0.0
        self.offset = 0.0
    def copy(self):
        cs = ColorSettings()
        cs.cmap_index = self.cmap_index
        cs.display_min = self.display_min
        cs.display_max = self.display_max
        cs.contrast = self.contrast
        cs.offset = self.offset
        return cs

# ================================================================
# БЛОК 5: 3D-виджет (OpenGL)
# ================================================================
class GLWidget(QGLWidget):
    def __init__(self, parent=None):
        fmt = QGLFormat()
        fmt.setDepth(True)
        fmt.setDoubleBuffer(True)
        super().__init__(fmt, parent)
        self.setMinimumSize(400, 400)
        self.setFocusPolicy(Qt.StrongFocus)
        self.setMouseTracking(True)
        self.afm_data = None
        self.geometry_channel = None
        self.overlay_channel = None
        self.scale = 1.0
        self.color_settings = ColorSettings()
        self.rot_x = 30
        self.rot_y = 45
        self.zoom = -200
        self.last_pos = None
        self.vertices = None
        self.colors = None
        self.indices = None
        self.vertex_count = 0
        self.wall_vertices = None
        self.wall_colors = None
        self.wall_indices = None
        self.wall_normals = None
        self.cut_active = False
        self.clip_plane_equation = None
        self.cut_line_2d = None
        self.part1_visible = True
        self.part2_visible = True
        self.main_window = parent
        self.timer = QTimer()
        self.timer.timeout.connect(self.update)
        self.timer.start(30)

    def load_data(self, afm_data):
        self.afm_data = afm_data
        if afm_data is None:
            return
        if afm_data.channel_names:
            self.geometry_channel = afm_data.channel_names[0]
            self.overlay_channel = None
        self.cut_active = False
        self.clip_plane_equation = None
        self.cut_line_2d = None
        self.part1_visible = True
        self.part2_visible = True
        self.wall_vertices = None
        self.wall_colors = None
        self.wall_indices = None
        self.wall_normals = None
        data = afm_data.get_data(self.geometry_channel)
        if data is not None:
            self.color_settings.set_display_range(data.min(), data.max())
        self.build_surface()
        self.update()

    def set_color_settings(self, color_settings):
        self.color_settings = color_settings
        self.update_colors()
        self.update_wall_colors()
        self.update()

    def set_geometry_channel(self, channel):
        if self.afm_data and channel in self.afm_data.channels:
            self.geometry_channel = channel
            if self.overlay_channel is None:
                data = self.afm_data.get_data(channel)
                if data is not None:
                    self.color_settings.set_display_range(data.min(), data.max())
            self.build_surface()
            if self.cut_active:
                x1, y1, x2, y2 = self.cut_line_2d
                self.build_wall(x1, y1, x2, y2)
            self.update()

    def set_overlay_channel(self, channel):
        if self.afm_data and (channel is None or channel in self.afm_data.channels):
            self.overlay_channel = channel
            if channel is not None:
                data = self.afm_data.get_data(channel)
                if data is not None:
                    self.color_settings.set_display_range(data.min(), data.max())
            else:
                geo_data = self.afm_data.get_data(self.geometry_channel)
                if geo_data is not None:
                    self.color_settings.set_display_range(geo_data.min(), geo_data.max())
            self.build_surface()
            if self.cut_active:
                x1, y1, x2, y2 = self.cut_line_2d
                self.build_wall(x1, y1, x2, y2)
            self.update()

    def build_surface(self):
        if self.afm_data is None:
            return
        geo_data = self.afm_data.get_data(self.geometry_channel)
        if geo_data is None:
            return
        if self.overlay_channel and self.overlay_channel in self.afm_data.channels:
            color_data = self.afm_data.get_data(self.overlay_channel)
            if self.color_settings.display_min is None:
                self.color_settings.set_display_range(color_data.min(), color_data.max())
        else:
            color_data = geo_data
            if self.color_settings.display_min is None:
                self.color_settings.set_display_range(geo_data.min(), geo_data.max())
        rows, cols = geo_data.shape
        z_min_geo = geo_data.min()
        z_max_geo = geo_data.max()
        z_range_geo = max(z_max_geo - z_min_geo, 1)
        self.scale = rows / z_range_geo * 0.2
        z_offset = z_min_geo * self.scale
        vertices = []
        colors = []
        indices = []
        cx = cols / 2
        cy = rows / 2
        step = 2 if rows >= 256 or cols >= 256 else 1
        for i in range(0, rows - step, step):
            for j in range(0, cols - step, step):
                z00 = geo_data[i, j] * self.scale - z_offset
                z01 = geo_data[i, j+step] * self.scale - z_offset
                z10 = geo_data[i+step, j] * self.scale - z_offset
                z11 = geo_data[i+step, j+step] * self.scale - z_offset
                x0 = j - cx; x1 = j+step - cx
                y0 = i - cy; y1 = i+step - cy
                base = len(vertices)
                vertices.append([x0, z00, y0])
                vertices.append([x1, z01, y0])
                vertices.append([x0, z10, y1])
                vertices.append([x1, z11, y1])
                c00 = color_data[i, j]
                c01 = color_data[i, j+step]
                c10 = color_data[i+step, j]
                c11 = color_data[i+step, j+step]
                for c in [c00, c01, c10, c11]:
                    colors.append(self.color_settings.get_color(c))
                indices.extend([base, base+1, base+2])
                indices.extend([base+1, base+3, base+2])
        self.vertices = np.array(vertices, dtype=np.float32) if vertices else None
        self.colors = np.array(colors, dtype=np.float32) if colors else None
        self.indices = np.array(indices, dtype=np.uint32) if indices else None
        self.vertex_count = len(vertices) if vertices else 0

    def update_colors(self):
        if self.afm_data is None or self.vertices is None:
            return
        if self.overlay_channel and self.overlay_channel in self.afm_data.channels:
            color_data = self.afm_data.get_data(self.overlay_channel)
        else:
            geo_data = self.afm_data.get_data(self.geometry_channel)
            color_data = geo_data
        rows, cols = color_data.shape
        if len(self.colors) != self.vertex_count * 3:
            self.build_surface()
            return
        idx = 0
        for i in range(0, rows-1, 2):
            for j in range(0, cols-1, 2):
                c00 = color_data[i, j]
                c01 = color_data[i, j+1]
                c10 = color_data[i+1, j]
                c11 = color_data[i+1, j+1]
                for c in [c00, c01, c10, c11]:
                    self.colors[idx] = self.color_settings.get_color(c)
                    idx += 1

    def bilinear_interp(self, data, x, y):
        rows, cols = data.shape
        x = max(0, min(cols-1, x))
        y = max(0, min(rows-1, y))
        x0 = int(np.floor(x)); x1 = min(x0+1, cols-1)
        y0 = int(np.floor(y)); y1 = min(y0+1, rows-1)
        fx = x - x0; fy = y - y0
        v00 = data[y0, x0]; v10 = data[y0, x1]
        v01 = data[y1, x0]; v11 = data[y1, x1]
        return (1-fx)*(1-fy)*v00 + fx*(1-fy)*v10 + (1-fx)*fy*v01 + fx*fy*v11

    def build_wall(self, x1, y1, x2, y2):
        if self.afm_data is None:
            return
        geo_data = self.afm_data.get_data(self.geometry_channel)
        if geo_data is None:
            return
        if self.overlay_channel and self.overlay_channel in self.afm_data.channels:
            color_data = self.afm_data.get_data(self.overlay_channel)
        else:
            color_data = geo_data
        rows, cols = geo_data.shape
        cx, cy = cols/2, rows/2
        z_offset = geo_data.min() * self.scale
        dx = x2 - x1
        dy = y2 - y1
        length = np.sqrt(dx*dx + dy*dy)
        if length < 0.1:
            return
        dx /= length
        dy /= length
        corners = [(0,0), (0,rows), (cols,0), (cols,rows)]
        min_t = float('inf'); max_t = -float('inf')
        for j, i in corners:
            t = (j - x1)*dx + (i - y1)*dy
            min_t = min(min_t, t)
            max_t = max(max_t, t)
        margin = 0.5
        min_t -= margin
        max_t += margin0
        num_points = max(10, int((max_t - min_t) / 0.1))
        thickness = 0.05
        wall_vertices = []
        wall_colors = []
        wall_indices = []
        wall_normals = []
        for k in range(num_points + 1):
            t = min_t + (max_t - min_t) * k / num_points
            x = x1 + dx*t
            y = y1 + dy*t
            z_surface = self.bilinear_interp(geo_data, x, y) * self.scale - z_offset
            c_val = self.bilinear_interp(color_data, x, y)
            color_surface = self.color_settings.get_color(c_val)
            color_bottom = [c*0.3 for c in color_surface]
            nx = -dy; nz = dx
            wall_vertices.append([x - cx + nx*thickness, 0.0, y - cy + nz*thickness])
            wall_vertices.append([x - cx + nx*thickness, z_surface, y - cy + nz*thickness])
            wall_vertices.append([x - cx - nx*thickness, 0.0, y - cy - nz*thickness])
            wall_vertices.append([x - cx - nx*thickness, z_surface, y - cy - nz*thickness])
            wall_colors.extend([color_bottom, color_surface, color_bottom, color_surface])
            wall_normals.extend([[nx,0.0,nz], [nx,0.0,nz], [-nx,0.0,-nz], [-nx,0.0,-nz]])
            if k > 0:
                base = (k-1)*4
                wall_indices.extend([base, base+1, base+4])
                wall_indices.extend([base+1, base+5, base+4])
                wall_indices.extend([base+2, base+6, base+3])
                wall_indices.extend([base+3, base+6, base+7])
                if k == 1:
                    wall_indices.extend([base, base+2, base+1])
                    wall_indices.extend([base+1, base+2, base+3])
                if k == num_points:
                    wall_indices.extend([base+4, base+6, base+5])
                    wall_indices.extend([base+5, base+6, base+7])
        if wall_vertices:
            self.wall_vertices = np.array(wall_vertices, dtype=np.float32)
            self.wall_colors = np.array(wall_colors, dtype=np.float32)
            self.wall_indices = np.array(wall_indices, dtype=np.uint32)
            self.wall_normals = np.array(wall_normals, dtype=np.float32)

    def update_wall_colors(self):
        if self.cut_active and self.cut_line_2d is not None:
            x1, y1, x2, y2 = self.cut_line_2d
            self.build_wall(x1, y1, x2, y2)

    def split_data(self, x1, y1, x2, y2):
        if self.afm_data is None:
            return
        geo_data = self.afm_data.get_data(self.geometry_channel)
        if geo_data is None:
            return
        rows, cols = geo_data.shape
        cx, cy = cols/2, rows/2
        z_offset = geo_data.min() * self.scale
        p1 = np.array([x1 - cx, 0.0, y1 - cy])
        p2 = np.array([x2 - cx, 0.0, y2 - cy])
        line_vec = p2 - p1
        up_vec = np.array([0.0, 1.0, 0.0])
        normal = np.cross(line_vec, up_vec)
        norm_len = np.linalg.norm(normal)
        if norm_len < 1e-6:
            up_vec = np.array([0.0, 0.0, 1.0])
            normal = np.cross(line_vec, up_vec)
            norm_len = np.linalg.norm(normal)
            if norm_len < 1e-6:
                return
        normal /= norm_len
        d = -np.dot(normal, p1)
        self.clip_plane_equation = (normal[0], normal[1], normal[2], d)
        self.cut_active = True
        self.cut_line_2d = (x1, y1, x2, y2)
        self.part1_visible = True
        self.part2_visible = True
        self.build_wall(x1, y1, x2, y2)
        self.update()

    def reset_cut(self):
        self.cut_active = False
        self.clip_plane_equation = None
        self.cut_line_2d = None
        self.part1_visible = True
        self.part2_visible = True
        self.wall_vertices = None
        self.wall_colors = None
        self.wall_indices = None
        self.wall_normals = None
        self.update()

    def toggle_part(self, side):
        if not self.cut_active:
            return
        if side == 1:
            if not self.part1_visible and not self.part2_visible:
                self.part2_visible = True
            self.part1_visible = not self.part1_visible
            if self.main_window:
                s = LANGUAGES.get(self.main_window.current_language, LANGUAGES["ru"])
                msg = s["part_shown1"] if self.part1_visible else s["part_hidden1"]
                self.main_window.statusBar().showMessage(msg)
        elif side == 2:
            if not self.part1_visible and not self.part2_visible:
                self.part1_visible = True
            self.part2_visible = not self.part2_visible
            if self.main_window:
                s = LANGUAGES.get(self.main_window.current_language, LANGUAGES["ru"])
                msg = s["part_shown2"] if self.part2_visible else s["part_hidden2"]
                self.main_window.statusBar().showMessage(msg)
        self.update()

    def initializeGL(self):
        glClearColor(0.15, 0.15, 0.15, 1.0)
        glEnable(GL_DEPTH_TEST)
        glEnable(GL_LIGHTING)
        glEnable(GL_LIGHT0)
        glEnable(GL_COLOR_MATERIAL)
        glColorMaterial(GL_FRONT_AND_BACK, GL_AMBIENT_AND_DIFFUSE)
        glDisable(GL_CULL_FACE)
        glLightfv(GL_LIGHT0, GL_POSITION, [0.0, 100.0, 100.0, 1.0])
        glLightfv(GL_LIGHT0, GL_AMBIENT, [0.3, 0.3, 0.3, 1.0])
        glLightfv(GL_LIGHT0, GL_DIFFUSE, [0.8, 0.8, 0.8, 1.0])
        glMatrixMode(GL_PROJECTION)
        glLoadIdentity()
        gluPerspective(45, self.width()/self.height(), 1.0, 1000.0)
        glMatrixMode(GL_MODELVIEW)

    def resizeGL(self, w, h):
        glViewport(0, 0, w, h)
        glMatrixMode(GL_PROJECTION)
        glLoadIdentity()
        gluPerspective(45, w/h, 1.0, 1000.0)
        glMatrixMode(GL_MODELVIEW)

    def paintGL(self):
        glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT)
        glLoadIdentity()
        glTranslatef(0.0, 0.0, self.zoom)
        glRotatef(self.rot_x, 1.0, 0.0, 0.0)
        glRotatef(self.rot_y, 0.0, 1.0, 0.0)
        if self.cut_active and self.clip_plane_equation is not None:
            a,b,c,d = self.clip_plane_equation
            if not self.part2_visible:
                glEnable(GL_CLIP_PLANE0)
                glClipPlane(GL_CLIP_PLANE0, [a,b,c,d])
            else:
                glDisable(GL_CLIP_PLANE0)
            if not self.part1_visible:
                glEnable(GL_CLIP_PLANE1)
                glClipPlane(GL_CLIP_PLANE1, [-a,-b,-c,-d])
            else:
                glDisable(GL_CLIP_PLANE1)
        else:
            glDisable(GL_CLIP_PLANE0)
            glDisable(GL_CLIP_PLANE1)
        if self.cut_active and self.wall_vertices is not None and self.wall_indices is not None:
            glEnable(GL_LIGHTING)
            glEnableClientState(GL_VERTEX_ARRAY)
            glEnableClientState(GL_COLOR_ARRAY)
            glEnableClientState(GL_NORMAL_ARRAY)
            glVertexPointer(3, GL_FLOAT, 0, self.wall_vertices)
            glColorPointer(3, GL_FLOAT, 0, self.wall_colors)
            glNormalPointer(GL_FLOAT, 0, self.wall_normals)
            glDrawElements(GL_TRIANGLES, len(self.wall_indices), GL_UNSIGNED_INT, self.wall_indices)
            glDisableClientState(GL_VERTEX_ARRAY)
            glDisableClientState(GL_COLOR_ARRAY)
            glDisableClientState(GL_NORMAL_ARRAY)
            glDisable(GL_LIGHTING)
        if self.vertex_count > 0:
            glEnable(GL_LIGHTING)
            glEnableClientState(GL_VERTEX_ARRAY)
            glEnableClientState(GL_COLOR_ARRAY)
            glVertexPointer(3, GL_FLOAT, 0, self.vertices)
            glColorPointer(3, GL_FLOAT, 0, self.colors)
            glDrawElements(GL_TRIANGLES, len(self.indices), GL_UNSIGNED_INT, self.indices)
            glDisableClientState(GL_VERTEX_ARRAY)
            glDisableClientState(GL_COLOR_ARRAY)
            glDisable(GL_LIGHTING)
        glDisable(GL_LIGHTING)
        glColor3f(0.2, 0.2, 0.2)
        z_level = 0.0
        glBegin(GL_LINES)
        for i in range(-100, 101, 20):
            glVertex3f(i, z_level, -100)
            glVertex3f(i, z_level, 100)
            glVertex3f(-100, z_level, i)
            glVertex3f(100, z_level, i)
        glEnd()
        glEnable(GL_LIGHTING)

    def mousePressEvent(self, event):
        if event.button() == Qt.LeftButton:
            self.last_pos = event.pos()
    def mouseMoveEvent(self, event):
        if event.buttons() & Qt.LeftButton and self.last_pos is not None:
            dx = event.pos().x() - self.last_pos.x()
            dy = event.pos().y() - self.last_pos.y()
            self.rot_y += dx * 0.5
            self.rot_x += dy * 0.5
            self.last_pos = event.pos()
            self.update()
    def wheelEvent(self, event):
        self.zoom += event.angleDelta().y() / 120 * 10
        self.update()

# ================================================================
# БЛОК 6: 2D-виджет (без профиля)
# ================================================================
class CutView2D(QWidget):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setMinimumSize(400, 400)
        self.setMouseTracking(True)
        self.setFocusPolicy(Qt.StrongFocus)
        self.afm_data = None
        self.display_channel = None
        self.z_min = 0
        self.z_max = 1
        self.z_range = 1
        self.color_settings = ColorSettings()
        self.filename = ""
        self.cut_start = None
        self.cut_end = None
        self.mouse_pos = None
        self.cut_line = None
        self.cut_mode = False
        self.roughness_mode = False
        self.selection_start = None
        self.selection_end = None
        self.is_selecting = False
        self.stats_text = ""
        self.has_selection = False
        self.main_window = parent
        self.update()

    def load_data(self, afm_data, display_channel=None):
        self.afm_data = afm_data
        if afm_data is None:
            return
        if display_channel is None and afm_data.channel_names:
            self.display_channel = afm_data.channel_names[0]
        else:
            self.display_channel = display_channel
        data = afm_data.get_data(self.display_channel)
        if data is not None:
            self.z_min = data.min()
            self.z_max = data.max()
            self.z_range = max(self.z_max - self.z_min, 1)
            self.color_settings.set_display_range(self.z_min, self.z_max)
        self.filename = afm_data.filename
        self.cut_start = None
        self.cut_end = None
        self.mouse_pos = None
        self.cut_line = None
        self.cut_mode = False
        self.roughness_mode = False
        self.selection_start = None
        self.selection_end = None
        self.stats_text = ""
        self.has_selection = False
        self.update()

    def set_color_settings(self, color_settings):
        self.color_settings = color_settings
        self.update()

    def set_display_channel(self, channel):
        if self.afm_data and channel in self.afm_data.channels:
            self.display_channel = channel
            data = self.afm_data.get_data(channel)
            if data is not None:
                self.z_min = data.min()
                self.z_max = data.max()
                self.z_range = max(self.z_max - self.z_min, 1)
                self.color_settings.set_display_range(self.z_min, self.z_max)
            self.update()

    def set_cmap(self, idx):
        self.color_settings.cmap_index = idx
        self.update()

    def get_color(self, value):
        return self.color_settings.get_color(value)

    def data_to_pixel(self, px, py):
        data = self.afm_data.get_data(self.display_channel) if self.afm_data else None
        if data is None:
            return 0, 0
        w, h = self.width(), self.height()
        rows, cols = data.shape
        margin = 30
        draw_w = w - 2*margin
        draw_h = int((h * 2/3) - 2*margin)
        scale = min(draw_w/cols, draw_h/rows) if draw_h > 0 else 1
        draw_w = int(cols*scale)
        draw_h = int(rows*scale)
        x_off = (w - draw_w)//2
        y_off = ((int(h * 2/3)) - draw_h)//2
        return x_off + (px/cols)*draw_w, y_off + (py/rows)*draw_h

    def pixel_to_data(self, x, y):
        data = self.afm_data.get_data(self.display_channel) if self.afm_data else None
        if data is None:
            return 0, 0
        w, h = self.width(), self.height()
        rows, cols = data.shape
        margin = 30
        draw_w = w - 2*margin
        draw_h = int((h * 2/3) - 2*margin)
        scale = min(draw_w/cols, draw_h/rows) if draw_h > 0 else 1
        draw_w = int(cols*scale)
        draw_h = int(rows*scale)
        x_off = (w - draw_w)//2
        y_off = ((int(h * 2/3)) - draw_h)//2
        px = (x - x_off) / draw_w * cols
        py = (y - y_off) / draw_h * rows
        return max(0, min(cols-1, px)), max(0, min(rows-1, py))

    def calculate_roughness(self, x1, y1, x2, y2):
        data = self.afm_data.get_data(self.display_channel) if self.afm_data else None
        if data is None:
            return None, None, None
        rows, cols = data.shape
        x1 = int(max(0, min(cols-1, x1)))
        x2 = int(max(0, min(cols-1, x2)))
        y1 = int(max(0, min(rows-1, y1)))
        y2 = int(max(0, min(rows-1, y2)))
        if x1 > x2: x1, x2 = x2, x1
        if y1 > y2: y1, y2 = y2, y1
        if x2 - x1 < 2 or y2 - y1 < 2:
            return None, None, None
        region = data[y1:y2, x1:x2]
        flat = region.flatten()
        flat = flat[flat != 0]
        if len(flat) < 10:
            return None, None, None
        mean = np.mean(flat)
        deviations = flat - mean
        Ra = np.mean(np.abs(deviations))
        Rq = np.sqrt(np.mean(deviations**2))
        return Ra, Rq, mean

    def paintEvent(self, event):
        if self.afm_data is None:
            painter = QPainter(self)
            painter.fillRect(self.rect(), QColor(30,30,30))
            painter.setPen(QColor(150,150,150))
            s = LANGUAGES.get(self.main_window.current_language, LANGUAGES["ru"])
            painter.drawText(self.rect(), Qt.AlignCenter, s["no_data"])
            painter.end()
            return
        data = self.afm_data.get_data(self.display_channel)
        if data is None:
            return
        painter = QPainter(self)
        painter.setRenderHint(QPainter.Antialiasing)
        w, h = self.width(), self.height()
        rows, cols = data.shape
        s = LANGUAGES.get(self.main_window.current_language, LANGUAGES["ru"])
        top_height = int(h * 2 / 3)
        bottom_height = h - top_height
        margin = 30
        draw_w = w - 2*margin
        draw_h = top_height - 2*margin
        if draw_w > 0 and draw_h > 0:
            img_array = np.zeros((rows, cols, 3), dtype=np.uint8)
            for i in range(rows):
                for j in range(cols):
                    color = self.get_color(data[i,j])
                    img_array[i,j] = np.array([color[0]*255, color[1]*255, color[2]*255], dtype=np.uint8)
            if self.cut_line is not None and self.main_window and self.main_window.gl_widget.cut_active:
                x1, y1, x2, y2 = self.cut_line
                part1_visible = self.main_window.gl_widget.part1_visible
                part2_visible = self.main_window.gl_widget.part2_visible
                for i in range(rows):
                    for j in range(cols):
                        cross = (x2 - x1)*(i - y1) - (y2 - y1)*(j - x1)
                        if cross > 0 and not part1_visible:
                            if i % 4 == 0 or j % 4 == 0:
                                img_array[i,j] = [180, 60, 60]
                        elif cross < 0 and not part2_visible:
                            if i % 4 == 0 or j % 4 == 0:
                                img_array[i,j] = [180, 180, 60]
            img = QImage(img_array.data, cols, rows, 3*cols, QImage.Format_RGB888)
            scale = min(draw_w/cols, draw_h/rows)
            draw_w_img = int(cols*scale)
            draw_h_img = int(rows*scale)
            x_off = (w - draw_w_img)//2
            y_off = (top_height - draw_h_img)//2
            painter.drawImage(QPoint(x_off, y_off), img.scaled(draw_w_img, draw_h_img, Qt.KeepAspectRatio, Qt.SmoothTransformation))
            # Точки A и B
            if self.cut_start is not None:
                x, y = self.data_to_pixel(self.cut_start[0], self.cut_start[1])
                painter.setBrush(QBrush(QColor(255, 255, 0)))
                painter.drawEllipse(QPoint(int(x), int(y)), 8, 8)
                painter.drawText(int(x) + 12, int(y) + 5, "A")
            if self.cut_end is not None:
                x, y = self.data_to_pixel(self.cut_end[0], self.cut_end[1])
                painter.setBrush(QBrush(QColor(0, 255, 0)))
                painter.drawEllipse(QPoint(int(x), int(y)), 8, 8)
                painter.drawText(int(x) + 12, int(y) + 5, "B")
            # Пунктир от A к курсору
            if self.cut_start is not None and self.mouse_pos is not None and self.cut_end is None and self.cut_mode:
                x1, y1 = self.data_to_pixel(self.cut_start[0], self.cut_start[1])
                x2, y2 = self.data_to_pixel(self.mouse_pos[0], self.mouse_pos[1])
                painter.setPen(QPen(QColor(255, 150, 0), 2, Qt.DashLine))
                painter.drawLine(int(x1), int(y1), int(x2), int(y2))
            # Пунктир между A и B
            if self.cut_start is not None and self.cut_end is not None:
                x1, y1 = self.data_to_pixel(self.cut_start[0], self.cut_start[1])
                x2, y2 = self.data_to_pixel(self.cut_end[0], self.cut_end[1])
                painter.setPen(QPen(QColor(255, 150, 0), 2, Qt.DashLine))
                painter.drawLine(int(x1), int(y1), int(x2), int(y2))
            # Сплошная линия разреза
            if self.cut_line is not None:
                x1, y1, x2, y2 = self.cut_line
                dx = x2 - x1
                dy = y2 - y1
                length = np.sqrt(dx*dx + dy*dy)
                if length > 0:
                    dx /= length
                    dy /= length
                    t_vals = []
                    if dx != 0:
                        t_vals.append((0 - x1) / dx)
                        t_vals.append((cols - 1 - x1) / dx)
                    if dy != 0:
                        t_vals.append((0 - y1) / dy)
                        t_vals.append((rows - 1 - y1) / dy)
                    t_min = -1e9
                    t_max = 1e9
                    for t in t_vals:
                        xt = x1 + t*dx
                        yt = y1 + t*dy
                        if 0 <= xt < cols and 0 <= yt < rows:
                            t_min = max(t_min, min(t, 1e9))
                            t_max = min(t_max, max(t, -1e9))
                    if t_min < t_max:
                        x_start = x1 + t_min*dx
                        y_start = y1 + t_min*dy
                        x_end = x1 + t_max*dx
                        y_end = y1 + t_max*dy
                        px1, py1 = self.data_to_pixel(x_start, y_start)
                        px2, py2 = self.data_to_pixel(x_end, y_end)
                        painter.setPen(QPen(QColor(255, 0, 0), 3, Qt.SolidLine))
                        painter.drawLine(int(px1), int(py1), int(px2), int(py2))
            # Прямоугольник для шероховатости
            if self.has_selection and self.selection_start is not None and self.selection_end is not None and self.roughness_mode:
                x1, y1 = self.data_to_pixel(self.selection_start[0], self.selection_start[1])
                x2, y2 = self.data_to_pixel(self.selection_end[0], self.selection_end[1])
                painter.setPen(QPen(QColor(0, 255, 0), 2, Qt.DashLine))
                painter.setBrush(QBrush(QColor(0, 255, 0, 30)))
                painter.drawRect(int(min(x1,x2)), int(min(y1,y2)),
                                 int(abs(x2-x1)), int(abs(y2-y1)))
        # ---------- Информация ----------
        painter.setPen(QColor(200,200,200))
        painter.setFont(QFont("Arial", 9))
        name = self.filename if self.filename else "Без названия"
        unit = self.afm_data.get_unit(self.display_channel) if self.afm_data else ""
        cmap_name = COLOR_MAP_NAMES[self.color_settings.cmap_index] if self.color_settings.cmap_index < len(COLOR_MAP_NAMES) else "?"
        info_lines = [
            s["info_file"].format(name),
            s["info_channel"].format(self.display_channel if self.display_channel else ''),
            s["info_cmap_unit"].format(cmap_name, unit)
        ]
        y_pos = 20
        for line in info_lines:
            painter.drawText(10, y_pos, line)
            y_pos += 16
        if self.stats_text:
            painter.setPen(QColor(200,200,0))
            painter.setFont(QFont("Arial", 10, QFont.Bold))
            lines = self.stats_text.split(' | ')
            y_pos = top_height + bottom_height - 35
            for line in lines:
                painter.drawText(10, y_pos, line)
                y_pos += 16
        mode_y = y_pos + 10
        if self.cut_mode:
            painter.setPen(QColor(255,100,100))
            painter.setFont(QFont("Arial", 9))
            if self.cut_start is None:
                text = s["cut_hint_a"]
            elif self.cut_end is None:
                text = s["cut_hint_b"]
            else:
                text = s["cut_done"]
            painter.drawText(10, mode_y, text)
            mode_y += 20
        if self.roughness_mode:
            painter.setPen(QColor(100,200,100))
            painter.setFont(QFont("Arial", 9))
            painter.drawText(10, mode_y, s["roughness_hint"])
            mode_y += 20
        if self.cut_line is not None and self.main_window and self.main_window.gl_widget.cut_active:
            if mode_y < top_height + 20:
                mode_y = top_height + 20
            painter.setPen(QColor(255, 50, 50))
            painter.setFont(QFont("Arial", 9))
            text_rect = QRect(10, mode_y, w - 20, 40)
            painter.drawText(text_rect, Qt.TextWordWrap, s["color_cut_hint"])
        painter.end()

    def mousePressEvent(self, event):
        if event.button() == Qt.LeftButton and self.afm_data is not None:
            px, py = self.pixel_to_data(event.pos().x(), event.pos().y())
            if self.cut_line is not None and self.main_window and self.main_window.gl_widget.cut_active:
                if self.cut_start is not None:
                    dist_a = np.sqrt((px - self.cut_start[0])**2 + (py - self.cut_start[1])**2)
                    if dist_a < 5:
                        return
                if self.cut_end is not None:
                    dist_b = np.sqrt((px - self.cut_end[0])**2 + (py - self.cut_end[1])**2)
                    if dist_b < 5:
                        return
                x1, y1 = self.cut_line[0], self.cut_line[1]
                x2, y2 = self.cut_line[2], self.cut_line[3]
                cross = (x2 - x1)*(py - y1) - (y2 - y1)*(px - x1)
                if cross > 0:
                    self.main_window.toggle_part(1)
                else:
                    self.main_window.toggle_part(2)
                self.update()
                return
            if self.cut_mode:
                if self.cut_start is None:
                    self.cut_start = (px, py)
                    if self.main_window:
                        self.main_window.statusBar().showMessage('Точка A выбрана → кликните для точки B')
                    self.update()
                elif self.cut_end is None:
                    self.cut_end = (px, py)
                    self.cut_line = (self.cut_start[0], self.cut_start[1], px, py)
                    if self.main_window:
                        self.main_window.perform_cut(self.cut_start[0], self.cut_start[1], px, py)
                    self.cut_mode = False
                    if self.main_window:
                        self.main_window.cut_btn.setChecked(False)
                        self.main_window.cut_dock.setWindowTitle("2D вид")
                    self.update()
                return
            if self.roughness_mode:
                self.is_selecting = True
                self.selection_start = (px, py)
                self.selection_end = (px, py)
                self.has_selection = True
                self.stats_text = ""
                self.update()
                return

    def mouseMoveEvent(self, event):
        if self.afm_data is not None:
            px, py = self.pixel_to_data(event.pos().x(), event.pos().y())
            self.mouse_pos = (px, py)
            if self.is_selecting and self.roughness_mode:
                self.selection_end = (px, py)
                self.update()
            else:
                self.update()

    def mouseReleaseEvent(self, event):
        if event.button() == Qt.LeftButton and self.afm_data is not None:
            if self.is_selecting and self.roughness_mode:
                self.is_selecting = False
                if self.selection_start is not None and self.selection_end is not None:
                    x1, y1 = self.selection_start
                    x2, y2 = self.selection_end
                    if abs(x2 - x1) > 5 and abs(y2 - y1) > 5:
                        Ra, Rq, mean = self.calculate_roughness(x1, y1, x2, y2)
                        if Ra is not None:
                            self.stats_text = f"Ra = {Ra:.3f} нм | Rq = {Rq:.3f} нм | Mean = {mean:.3f} нм"
                            self.has_selection = True
                            if self.main_window:
                                self.main_window.statusBar().showMessage(f"Ra = {Ra:.3f} нм, Rq = {Rq:.3f} нм")
                        else:
                            self.stats_text = "Область слишком мала"
                            self.has_selection = False
                    else:
                        self.selection_start = None
                        self.selection_end = None
                        self.stats_text = ""
                        self.has_selection = False
                    self.update()

    def mouseDoubleClickEvent(self, event):
        self.cut_start = None
        self.cut_end = None
        self.cut_line = None
        self.cut_mode = False
        self.roughness_mode = False
        self.selection_start = None
        self.selection_end = None
        self.stats_text = ""
        self.has_selection = False
        self.update()
        if self.main_window:
            self.main_window.cut_btn.setChecked(False)
            self.main_window.roughness_btn.setChecked(False)
            self.main_window.statusBar().showMessage("Режимы сброшены")

    def set_cut_mode(self, enabled):
        self.cut_mode = enabled
        if enabled:
            self.roughness_mode = False
            self.cut_start = None
            self.cut_end = None
        else:
            self.cut_start = None
            self.cut_end = None
        self.update()

    def set_roughness_mode(self, enabled):
        self.roughness_mode = enabled
        if enabled:
            self.cut_mode = False
            self.cut_start = None
            self.cut_end = None
            self.cut_line = None
            self.selection_start = None
            self.selection_end = None
            self.stats_text = ""
            self.has_selection = False
        self.update()

    def reset_cut(self):
        self.cut_start = None
        self.cut_end = None
        self.cut_line = None
        self.cut_mode = False
        self.update()

# ================================================================
# БЛОК 7: Диалоги, браузер, главное окно
# ================================================================
class ColorBarWidget(QWidget):
    def __init__(self, color_settings, parent=None):
        super().__init__(parent)
        self.color_settings = color_settings
        self.setMinimumWidth(20)
        self.setMaximumWidth(30)
        self.setMinimumHeight(100)
    def paintEvent(self, event):
        painter = QPainter(self)
        w, h = self.width(), self.height()
        margin = 10
        bar_h = h - 2*margin
        bar_w = w - 4
        x0 = 2
        y0 = margin
        for i in range(bar_h):
            t = i / bar_h
            val = self.color_settings.display_min + t * (self.color_settings.display_max - self.color_settings.display_min)
            color = self.color_settings.get_color(val)
            painter.setPen(QColor(int(color[0]*255), int(color[1]*255), int(color[2]*255)))
            painter.drawLine(x0, y0 + i, x0 + bar_w, y0 + i)
        painter.setPen(QColor(200,200,200))
        painter.drawRect(x0, y0, bar_w, bar_h)
        painter.setPen(QColor(200,200,200))
        painter.setFont(QFont("Arial", 8))
        painter.drawText(x0, y0-2, f"{self.color_settings.display_max:.1f}")
        painter.drawText(x0, y0 + bar_h + 12, f"{self.color_settings.display_min:.1f}")
        painter.end()

class ColorSettingsDialog(QDialog):
    def __init__(self, afm_data, color_settings, gl_widget, cut_view, parent=None):
        super().__init__(parent)
        self.setAttribute(Qt.WA_DeleteOnClose)
        self.afm_data = afm_data
        self.color_settings = color_settings
        self.gl_widget = gl_widget
        self.cut_view = cut_view
        self.current_channel = self.afm_data.current_channel if afm_data else None
        self.parent_window = parent
        self.initial_settings = color_settings.copy()
        self.setWindowTitle("Настройка цвета")
        self.setModal(False)
        self.setMinimumWidth(550)
        self.setWindowFlags(self.windowFlags() & ~Qt.WindowContextHelpButtonHint)
        main_layout = QHBoxLayout(self)
        left_layout = QVBoxLayout()
        self.channel_label = QLabel(f"Канал: {self.current_channel}")
        left_layout.addWidget(self.channel_label)
        self.hist_widget = HistogramWidget()
        left_layout.addWidget(self.hist_widget, 1)
        self.update_histogram()
        self.min_slider = QSlider(Qt.Horizontal)
        self.min_slider.setRange(0, 1000)
        self.min_slider.setValue(0)
        self.min_slider.sliderReleased.connect(self.on_slider_released)
        self.min_slider.valueChanged.connect(self.on_min_changed)
        left_layout.addWidget(QLabel("Минимум"))
        left_layout.addWidget(self.min_slider)
        self.max_slider = QSlider(Qt.Horizontal)
        self.max_slider.setRange(0, 1000)
        self.max_slider.setValue(1000)
        self.max_slider.sliderReleased.connect(self.on_slider_released)
        self.max_slider.valueChanged.connect(self.on_max_changed)
        left_layout.addWidget(QLabel("Максимум"))
        left_layout.addWidget(self.max_slider)
        self.contrast_slider = QSlider(Qt.Horizontal)
        self.contrast_slider.setRange(-100, 100)
        self.contrast_slider.setValue(0)
        self.contrast_slider.sliderReleased.connect(self.on_slider_released)
        self.contrast_slider.valueChanged.connect(self.on_contrast_changed)
        left_layout.addWidget(QLabel("Контраст"))
        left_layout.addWidget(self.contrast_slider)
        self.offset_slider = QSlider(Qt.Horizontal)
        self.offset_slider.setRange(-100, 100)
        self.offset_slider.setValue(0)
        self.offset_slider.sliderReleased.connect(self.on_slider_released)
        self.offset_slider.valueChanged.connect(self.on_offset_changed)
        left_layout.addWidget(QLabel("Смещение"))
        left_layout.addWidget(self.offset_slider)
        btn_layout = QHBoxLayout()
        self.btn_auto = QPushButton("Авто")
        self.btn_auto.clicked.connect(self.auto_range)
        btn_layout.addWidget(self.btn_auto)
        self.btn_reset = QPushButton("Сбросить")
        self.btn_reset.clicked.connect(self.reset_settings)
        btn_layout.addWidget(self.btn_reset)
        self.btn_close = QPushButton("Закрыть")
        self.btn_close.clicked.connect(self.accept)
        btn_layout.addWidget(self.btn_close)
        left_layout.addLayout(btn_layout)
        main_layout.addLayout(left_layout, 2)
        self.color_bar = ColorBarWidget(color_settings)
        main_layout.addWidget(self.color_bar, 1)
        self.setLayout(main_layout)
        self.apply_timer = QTimer()
        self.apply_timer.setSingleShot(True)
        self.apply_timer.timeout.connect(self.apply_settings)
        self.sync_sliders()
        self.update_color_bar()
        self.retranslate_ui()

    def retranslate_ui(self):
        if self.parent_window:
            s = LANGUAGES.get(self.parent_window.current_language, LANGUAGES["ru"])
            self.setWindowTitle(s["color_dialog_title"])
            self.channel_label.setText(s["label_channel"].format(self.current_channel))
            for child in self.findChildren(QLabel):
                if child.text() in ["Минимум", "Максимум", "Контраст", "Смещение"]:
                    if child.text() == "Минимум": child.setText(s["label_min"])
                    elif child.text() == "Максимум": child.setText(s["label_max"])
                    elif child.text() == "Контраст": child.setText(s["label_contrast"])
                    elif child.text() == "Смещение": child.setText(s["label_offset"])
            for child in self.findChildren(QPushButton):
                if child.text() in ["Авто", "Сбросить", "Закрыть"]:
                    if child.text() == "Авто": child.setText(s["btn_auto"])
                    elif child.text() == "Сбросить": child.setText(s["btn_reset_color"])
                    elif child.text() == "Закрыть": child.setText(s["btn_close"])

    def update_histogram(self):
        if self.afm_data is None or self.current_channel is None:
            return
        data = self.afm_data.get_data(self.current_channel)
        if data is not None:
            self.hist_widget.set_data(data)
            self.hist_widget.set_display_range(self.color_settings.display_min, self.color_settings.display_max)

    def sync_sliders(self):
        data_min = self.hist_widget.min_val
        data_max = self.hist_widget.max_val
        if data_max - data_min == 0:
            return
        min_norm = (self.color_settings.display_min - data_min) / (data_max - data_min)
        max_norm = (self.color_settings.display_max - data_min) / (data_max - data_min)
        self.min_slider.blockSignals(True)
        self.max_slider.blockSignals(True)
        self.min_slider.setValue(int(min_norm * 1000))
        self.max_slider.setValue(int(max_norm * 1000))
        self.min_slider.blockSignals(False)
        self.max_slider.blockSignals(False)
        self.contrast_slider.blockSignals(True)
        self.offset_slider.blockSignals(True)
        self.contrast_slider.setValue(int(self.color_settings.contrast * 100))
        self.offset_slider.setValue(int(self.color_settings.offset * 100))
        self.contrast_slider.blockSignals(False)
        self.offset_slider.blockSignals(False)

    def apply_settings(self):
        self.color_settings.display_min = self.hist_widget.display_min
        self.color_settings.display_max = self.hist_widget.display_max
        self.color_settings.contrast = self.contrast_slider.value() / 100.0
        self.color_settings.offset = self.offset_slider.value() / 100.0
        self.gl_widget.set_color_settings(self.color_settings)
        self.cut_view.set_color_settings(self.color_settings)
        self.update_color_bar()

    def on_min_changed(self):
        data_min = self.hist_widget.min_val
        data_max = self.hist_widget.max_val
        if data_max - data_min == 0:
            return
        min_val = data_min + (self.min_slider.value() / 1000.0) * (data_max - data_min)
        max_val = self.hist_widget.display_max
        if min_val >= max_val:
            min_val = max_val - (data_max - data_min) * 0.01
        self.hist_widget.set_display_range(min_val, max_val)
        self.update_color_bar()

    def on_max_changed(self):
        data_min = self.hist_widget.min_val
        data_max = self.hist_widget.max_val
        if data_max - data_min == 0:
            return
        max_val = data_min + (self.max_slider.value() / 1000.0) * (data_max - data_min)
        min_val = self.hist_widget.display_min
        if max_val <= min_val:
            max_val = min_val + (data_max - data_min) * 0.01
        self.hist_widget.set_display_range(min_val, max_val)
        self.update_color_bar()

    def on_contrast_changed(self):
        self.apply_timer.start(50)
    def on_offset_changed(self):
        self.apply_timer.start(50)
    def on_slider_released(self):
        self.apply_settings()

    def auto_range(self):
        data = self.afm_data.get_data(self.current_channel)
        if data is None:
            return
        p_low = np.percentile(data, 2)
        p_high = np.percentile(data, 98)
        self.hist_widget.set_display_range(p_low, p_high)
        self.sync_sliders()
        self.apply_settings()

    def reset_settings(self):
        self.color_settings.display_min = self.initial_settings.display_min
        self.color_settings.display_max = self.initial_settings.display_max
        self.color_settings.contrast = self.initial_settings.contrast
        self.color_settings.offset = self.initial_settings.offset
        self.color_settings.cmap_index = self.initial_settings.cmap_index
        self.hist_widget.set_display_range(self.color_settings.display_min, self.color_settings.display_max)
        self.sync_sliders()
        self.apply_settings()

    def update_color_bar(self):
        self.color_bar.update()
    def accept(self):
        self.apply_settings()
        super().accept()

class HistogramWidget(QWidget):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setMinimumHeight(100)
        self.data = None
        self.bins = 50
        self.hist = None
        self.bin_edges = None
        self.min_val = 0
        self.max_val = 1
        self.display_min = 0
        self.display_max = 1
        self.setMinimumWidth(300)
    def set_data(self, data):
        self.data = data
        if data is not None:
            self.hist, self.bin_edges = np.histogram(data, bins=self.bins)
            self.min_val = data.min()
            self.max_val = data.max()
            self.display_min = self.min_val
            self.display_max = self.max_val
        else:
            self.hist = None
        self.update()
    def set_display_range(self, min_val, max_val):
        self.display_min = min_val
        self.display_max = max_val
        self.update()
    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.Antialiasing)
        w, h = self.width(), self.height()
        painter.fillRect(0, 0, w, h, QColor(40,40,40))
        if self.hist is None or self.data is None:
            painter.setPen(QColor(150,150,150))
            painter.drawText(10, 30, "Нет данных")
            painter.end()
            return
        hist_max = self.hist.max() if self.hist.max() > 0 else 1
        margin = 20
        draw_w = w - 2*margin
        draw_h = h - 2*margin
        bin_width = draw_w / len(self.hist)
        for i, count in enumerate(self.hist):
            x = margin + i*bin_width
            height = (count / hist_max) * draw_h
            painter.fillRect(int(x), int(h - margin - height), int(bin_width+1), int(height), QColor(100,100,100))
        data_range = self.max_val - self.min_val
        if data_range > 0:
            min_x = margin + ((self.display_min - self.min_val)/data_range)*draw_w
            max_x = margin + ((self.display_max - self.min_val)/data_range)*draw_w
            painter.setPen(QPen(QColor(255,200,0), 2))
            painter.drawLine(int(min_x), margin, int(min_x), h - margin)
            painter.drawLine(int(max_x), margin, int(max_x), h - margin)
            painter.setPen(QColor(255,255,255))
            painter.drawText(int(min_x)-20, margin-5, f"{self.display_min:.1f}")
            painter.drawText(int(max_x)-20, margin-5, f"{self.display_max:.1f}")
        painter.end()

class FileBrowser(QWidget):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.main_window = parent
        self.current_folder = ""
        self.files = []
        self.folders = []
        self.parent_folder = ""
        layout = QVBoxLayout(self)
        layout.setContentsMargins(5,5,5,5)
        top_widget = QWidget()
        top_layout = QHBoxLayout(top_widget)
        top_layout.setContentsMargins(0,0,0,0)
        self.btn_back = QPushButton("Назад")
        self.btn_back.clicked.connect(self.go_back)
        self.btn_back.setEnabled(False)
        top_layout.addWidget(self.btn_back)
        self.btn_folder = QPushButton("Выбрать папку")
        self.btn_folder.clicked.connect(self.select_folder)
        top_layout.addWidget(self.btn_folder)
        layout.addWidget(top_widget)
        self.file_list = QListWidget()
        self.file_list.setViewMode(QListWidget.IconMode)
        self.file_list.setResizeMode(QListWidget.Adjust)
        self.file_list.setSpacing(10)
        self.file_list.setWordWrap(True)
        self.file_list.setSelectionMode(QListWidget.SingleSelection)
        self.file_list.setFlow(QListWidget.LeftToRight)
        self.file_list.setWrapping(True)
        self.file_list.itemClicked.connect(self.on_item_clicked)
        self.file_list.itemDoubleClicked.connect(self.open_file)
        layout.addWidget(self.file_list)
        self.setMinimumWidth(350)
        self.setMaximumWidth(600)
        self.update_layout()
        self.retranslate_ui()

    def retranslate_ui(self):
        if self.main_window:
            s = LANGUAGES.get(self.main_window.current_language, LANGUAGES["ru"])
            self.btn_back.setText(s["file_browser_back"])
            self.btn_folder.setText(s["file_browser_folder"])

    def resizeEvent(self, event):
        super().resizeEvent(event)
        self.update_layout()
    def update_layout(self):
        width = self.file_list.width()
        if width <= 0:
            return
        if width < 400:
            cols = 1
            icon_size = 100
        elif width < 550:
            cols = 2
            icon_size = 110
        else:
            cols = 3
            icon_size = 120
        spacing = 10
        grid_width = (width - (cols+1)*spacing) // cols
        icon_size = min(icon_size, grid_width - 10)
        self.file_list.setIconSize(QtCore.QSize(icon_size, icon_size))
        self.file_list.setGridSize(QtCore.QSize(icon_size + 20, icon_size + 50))

    def select_folder(self):
        s = LANGUAGES.get(self.main_window.current_language, LANGUAGES["ru"]) if self.main_window else LANGUAGES["ru"]
        folder = QFileDialog.getExistingDirectory(self, s["folder_dialog_title"])
        if folder:
            self.current_folder = folder
            self.parent_folder = os.path.dirname(folder)
            self.btn_back.setEnabled(True)
            self.scan_folder()

    def go_back(self):
        if self.parent_folder and self.parent_folder != self.current_folder:
            self.current_folder = self.parent_folder
            self.parent_folder = os.path.dirname(self.current_folder)
            if self.parent_folder == self.current_folder or not self.parent_folder:
                self.btn_back.setEnabled(False)
            self.scan_folder()

    def scan_folder(self):
        self.files = []
        self.folders = []
        self.file_list.clear()
        if not self.current_folder:
            return
        items = sorted(os.listdir(self.current_folder))
        for item in items:
            full_path = os.path.join(self.current_folder, item)
            if os.path.isdir(full_path):
                self.folders.append(full_path)
                item_widget = QListWidgetItem(item)
                item_widget.setTextAlignment(Qt.AlignHCenter)
                icon = self.style().standardIcon(QStyle.SP_DirIcon)
                pixmap = icon.pixmap(120,120)
                item_widget.setIcon(QIcon(pixmap))
                s = LANGUAGES.get(self.main_window.current_language, LANGUAGES["ru"]) if self.main_window else LANGUAGES["ru"]
                item_widget.setToolTip(s["file_browser_folder_tooltip"].format(item))
                item_widget.setSizeHint(QtCore.QSize(140,160))
                self.file_list.addItem(item_widget)
        extensions = ['*.spm','*.sxm','*.ibw','*.jpk']
        for ext in extensions:
            pattern = os.path.join(self.current_folder, ext)
            self.files.extend(glob.glob(pattern))
        self.files.sort(key=os.path.getmtime, reverse=True)
        for file_path in self.files:
            name = os.path.basename(file_path)
            item = QListWidgetItem(name)
            item.setTextAlignment(Qt.AlignHCenter)
            item.setSizeHint(QtCore.QSize(140,160))
            try:
                afm_data = AFMData()
                if afm_data.load_spm(file_path):
                    data = afm_data.get_data()
                    if data is not None:
                        pixmap = self.create_thumbnail(data)
                        if pixmap:
                            item.setIcon(QIcon(pixmap))
                            item.setToolTip(name)
            except:
                pass
            self.file_list.addItem(item)
        self.update_layout()
        if self.main_window:
            s = LANGUAGES.get(self.main_window.current_language, LANGUAGES["ru"])
            self.main_window.statusBar().showMessage(s["file_browser_found"].format(len(self.files), len(self.folders)))

    def create_thumbnail(self, data, size=120):
        try:
            rows, cols = data.shape
            step = max(1, rows // size)
            data_small = data[::step, ::step]
            rows_s, cols_s = data_small.shape
            z_min, z_max = data_small.min(), data_small.max()
            z_range = max(z_max - z_min, 1)
            img_array = np.zeros((rows_s, cols_s, 3), dtype=np.uint8)
            for i in range(rows_s):
                for j in range(cols_s):
                    t = (data_small[i,j] - z_min) / z_range
                    t = max(0,min(1,t))
                    val = int(t*255)
                    img_array[i,j] = [val, int(val*0.85), int(val*0.7)]
            img = QImage(img_array.data, cols_s, rows_s, 3*cols_s, QImage.Format_RGB888)
            pixmap = QPixmap.fromImage(img)
            return pixmap.scaled(size, size, Qt.KeepAspectRatio, Qt.SmoothTransformation)
        except:
            return None

    def on_item_clicked(self, item):
        for i in range(self.file_list.count()):
            self.file_list.item(i).setBackground(Qt.transparent)
        item.setBackground(QColor(0,100,200,80))

    def open_file(self, item):
        text = item.text()
        for folder_path in self.folders:
            if os.path.basename(folder_path) == text:
                self.parent_folder = self.current_folder
                self.current_folder = folder_path
                self.btn_back.setEnabled(True)
                self.scan_folder()
                return
        index = self.file_list.row(item)
        file_index = index - len(self.folders)
        if 0 <= file_index < len(self.files):
            file_path = self.files[file_index]
            if self.main_window:
                self.main_window.open_file(file_path)

class SettingsDialog(QDialog):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setAttribute(Qt.WA_DeleteOnClose)
        self.parent = parent
        self.setWindowTitle("Настройки")
        self.setModal(False)
        self.setMinimumWidth(400)
        self.setWindowFlags(self.windowFlags() & ~Qt.WindowContextHelpButtonHint)
        layout = QVBoxLayout(self)
        lang_group = QGroupBox("Язык / Language / Мова")
        lang_layout = QVBoxLayout(lang_group)
        self.lang_combo = QComboBox()
        self.lang_combo.addItems(["Русский", "Беларуская", "English"])
        current_lang = parent.current_language if hasattr(parent, 'current_language') else "ru"
        if current_lang == "ru": self.lang_combo.setCurrentIndex(0)
        elif current_lang == "be": self.lang_combo.setCurrentIndex(1)
        else: self.lang_combo.setCurrentIndex(2)
        self.lang_combo.currentIndexChanged.connect(self.on_language_changed)
        lang_layout.addWidget(self.lang_combo)
        layout.addWidget(lang_group)
        theme_group = QGroupBox("Тема")
        theme_layout = QVBoxLayout(theme_group)
        self.theme_combo = QComboBox()
        self.theme_combo.addItems(["Светлая", "Тёмная"])
        is_dark = parent.is_dark_theme if hasattr(parent, 'is_dark_theme') else False
        self.theme_combo.setCurrentIndex(1 if is_dark else 0)
        self.theme_combo.currentIndexChanged.connect(self.on_theme_changed)
        theme_layout.addWidget(self.theme_combo)
        layout.addWidget(theme_group)
        self.button_box = QDialogButtonBox(QDialogButtonBox.Ok | QDialogButtonBox.Cancel)
        self.button_box.accepted.connect(self.accept)
        self.button_box.rejected.connect(self.reject)
        layout.addWidget(self.button_box)
        self.retranslate_ui()

    def retranslate_ui(self):
        if self.parent:
            s = LANGUAGES.get(self.parent.current_language, LANGUAGES["ru"])
            self.setWindowTitle(s["settings_dialog_title"])
            for child in self.findChildren(QGroupBox):
                if child.title() in ["Язык / Language / Мова", "Мова / Language / Language", "Language"]:
                    child.setTitle(s["lang_group"])
                elif child.title() in ["Тема", "Тэма", "Theme"]:
                    child.setTitle(s["theme_group"])
            self.theme_combo.setItemText(0, s["theme_light"])
            self.theme_combo.setItemText(1, s["theme_dark"])
            ok_btn = self.button_box.button(QDialogButtonBox.Ok)
            cancel_btn = self.button_box.button(QDialogButtonBox.Cancel)
            if ok_btn:
                ok_btn.setText(s["btn_ok"])
            if cancel_btn:
                cancel_btn.setText(s["btn_cancel"])

    def on_language_changed(self, index):
        lang_map = {0: "ru", 1: "be", 2: "en"}
        self.parent.change_language(lang_map.get(index, "ru"))
    def on_theme_changed(self, index):
        self.parent.change_theme(index == 1)

class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("StarBioCellView")
        self.setGeometry(50, 50, 1400, 900)
        self.app_data_folder = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'Клетки')
        if not os.path.exists(self.app_data_folder):
            os.makedirs(self.app_data_folder)
        self.afm_data = None
        self.color_settings = ColorSettings()
        self.current_language = "ru"
        self.is_dark_theme = False
        self.color_settings_dialog = None
        self.settings_dialog = None
        self.setup_ui()
        self.apply_theme()
        self.retranslate_ui()

    def setup_ui(self):
        central_widget = QWidget()
        self.setCentralWidget(central_widget)
        main_layout = QVBoxLayout(central_widget)
        main_layout.setContentsMargins(0, 0, 0, 0)
        main_layout.setSpacing(0)
        self.tab_widget = QTabWidget()
        self.tab_widget.setDocumentMode(True)
        self.tab_widget.setTabPosition(QTabWidget.North)
        self.tab_widget.setMinimumHeight(40)
        self.tab_widget.setStyleSheet("QTabBar::tab { height: 30px; min-width: 60px; font-size: 8pt; padding: 0 8px; }")
        # Вкладка "Файл"
        tab_file = QWidget()
        tab_file_layout = QHBoxLayout(tab_file)
        tab_file_layout.setContentsMargins(10, 5, 10, 5)
        self.btn_open = QPushButton(" Открыть")
        self.btn_open.setIcon(self.style().standardIcon(QStyle.SP_DialogOpenButton))
        self.btn_open.clicked.connect(self.open_file_dialog)
        tab_file_layout.addWidget(self.btn_open)
        self.btn_exit = QPushButton(" Выход")
        self.btn_exit.setIcon(self.style().standardIcon(QStyle.SP_DialogCloseButton))
        self.btn_exit.clicked.connect(self.close)
        tab_file_layout.addWidget(self.btn_exit)
        tab_file_layout.addStretch()
        self.tab_widget.addTab(tab_file, "Файл")
        # Вкладка "Вид"
        tab_view = QWidget()
        tab_view_layout = QHBoxLayout(tab_view)
        tab_view_layout.setContentsMargins(10, 5, 10, 5)
        self.btn_reset = QPushButton(" Сброс вида")
        self.btn_reset.setIcon(self.style().standardIcon(QStyle.SP_BrowserReload))
        self.btn_reset.clicked.connect(self.reset_view)
        tab_view_layout.addWidget(self.btn_reset)
        self.btn_screenshot = QPushButton(" Скриншот")
        self.btn_screenshot.setIcon(self.style().standardIcon(QStyle.SP_DialogSaveButton))
        self.btn_screenshot.clicked.connect(self.screenshot)
        tab_view_layout.addWidget(self.btn_screenshot)
        tab_view_layout.addStretch()
        self.tab_widget.addTab(tab_view, "Вид")
        # Вкладка "Инструменты"
        tab_tools = QWidget()
        tab_tools_layout = QHBoxLayout(tab_tools)
        tab_tools_layout.setContentsMargins(10, 5, 10, 5)
        self.cut_btn = QPushButton(" Разрез")
        self.cut_btn.setCheckable(True)
        self.cut_btn.setIcon(self.style().standardIcon(QStyle.SP_ArrowDown))
        self.cut_btn.clicked.connect(self.toggle_cut_mode)
        tab_tools_layout.addWidget(self.cut_btn)
        self.reset_cut_btn = QPushButton(" Сброс разреза")
        self.reset_cut_btn.setIcon(self.style().standardIcon(QStyle.SP_TrashIcon))
        self.reset_cut_btn.clicked.connect(self.reset_cut)
        tab_tools_layout.addWidget(self.reset_cut_btn)
        self.roughness_btn = QPushButton(" Шероховатость")
        self.roughness_btn.setCheckable(True)
        self.roughness_btn.setIcon(self.style().standardIcon(QStyle.SP_FileDialogDetailedView))
        self.roughness_btn.clicked.connect(self.toggle_roughness_mode)
        tab_tools_layout.addWidget(self.roughness_btn)
        tab_tools_layout.addStretch()
        self.tab_widget.addTab(tab_tools, "Инструменты")
        # Вкладка "Настройки"
        tab_settings = QWidget()
        tab_settings_layout = QHBoxLayout(tab_settings)
        tab_settings_layout.setContentsMargins(10, 5, 10, 5)
        self.btn_color = QPushButton(" Настройка цвета")
        self.btn_color.setIcon(self.style().standardIcon(QStyle.SP_FileDialogContentsView))
        self.btn_color.clicked.connect(self.open_color_settings)
        tab_settings_layout.addWidget(self.btn_color)
        self.btn_settings = QPushButton(" Настройки")
        self.btn_settings.setIcon(self.style().standardIcon(QStyle.SP_FileDialogDetailedView))
        self.btn_settings.clicked.connect(self.open_settings)
        tab_settings_layout.addWidget(self.btn_settings)
        tab_settings_layout.addStretch()
        self.tab_widget.addTab(tab_settings, "Настройки")
        main_layout.addWidget(self.tab_widget)
        self.tab_widget.currentChanged.connect(self.on_tab_changed)

        self.toolbar = self.addToolBar("Управление каналами")
        self.toolbar.setMovable(False)
        self.toolbar.setIconSize(QtCore.QSize(24, 24))
        self.label_geo = QLabel("Рельеф:")
        self.toolbar.addWidget(self.label_geo)
        self.geo_combo = QComboBox()
        self.geo_combo.setMinimumWidth(120)
        self.geo_combo.currentTextChanged.connect(self.on_geometry_changed)
        self.toolbar.addWidget(self.geo_combo)
        self.label_overlay = QLabel("Наложение:")
        self.toolbar.addWidget(self.label_overlay)
        self.overlay_combo = QComboBox()
        self.overlay_combo.setMinimumWidth(120)
        self.overlay_combo.addItem("(Рельеф)")
        self.overlay_combo.currentTextChanged.connect(self.on_overlay_changed)
        self.toolbar.addWidget(self.overlay_combo)
        self.toolbar.addSeparator()
        self.label_cmap = QLabel("Палитра:")
        self.toolbar.addWidget(self.label_cmap)
        self.cmap_combo = QComboBox()
        self.cmap_combo.addItems(COLOR_MAP_NAMES)
        self.cmap_combo.setMinimumWidth(100)
        self.cmap_combo.currentIndexChanged.connect(self.on_cmap_changed)
        self.toolbar.addWidget(self.cmap_combo)
        main_layout.addWidget(self.toolbar)

        self.gl_widget = GLWidget(self)
        main_layout.addWidget(self.gl_widget, 1)

        self.cut_dock = QDockWidget("2D вид", self)
        self.cut_dock.setAllowedAreas(Qt.RightDockWidgetArea | Qt.LeftDockWidgetArea)
        self.cut_dock.setFeatures(QDockWidget.DockWidgetMovable)
        self.cut_dock.setMaximumWidth(600)
        self.cut_dock.setMinimumWidth(450)
        self.cut_view = CutView2D(self)
        self.cut_view.main_window = self
        self.cut_dock.setWidget(self.cut_view)
        self.cut_dock.setMinimumSize(450, 450)
        self.addDockWidget(Qt.RightDockWidgetArea, self.cut_dock)
        self.cut_dock.show()

        self.browser_dock = QDockWidget("Файлы", self)
        self.browser_dock.setAllowedAreas(Qt.LeftDockWidgetArea | Qt.RightDockWidgetArea)
        self.browser_dock.setFeatures(QDockWidget.DockWidgetMovable)
        self.browser_dock.setMinimumWidth(350)
        self.browser_dock.setMaximumWidth(600)
        self.file_browser = FileBrowser(self)
        self.browser_dock.setWidget(self.file_browser)
        self.addDockWidget(Qt.LeftDockWidgetArea, self.browser_dock)
        self.browser_dock.resize(380, self.browser_dock.height())
        self.file_browser.current_folder = self.app_data_folder
        self.file_browser.parent_folder = os.path.dirname(self.app_data_folder)
        self.file_browser.scan_folder()
        self.statusBar().showMessage(f"Готов к работе. База данных: {self.app_data_folder}")
        QShortcut(QKeySequence("Ctrl+O"), self, self.open_file_dialog)
        QShortcut(QKeySequence("R"), self, self.reset_view)
        QShortcut(QKeySequence("C"), self, self.toggle_cut_mode)

    def on_tab_changed(self, index):
        if self.tab_widget.tabText(index) != "Инструменты":
            if self.cut_btn.isChecked():
                self.cut_btn.setChecked(False)
                self.cut_view.set_cut_mode(False)
                self.cut_dock.setWindowTitle("2D вид")
                self.statusBar().showMessage("Режим разреза отключён")
            if self.roughness_btn.isChecked():
                self.roughness_btn.setChecked(False)
                self.cut_view.set_roughness_mode(False)
                self.cut_dock.setWindowTitle("2D вид")
                self.statusBar().showMessage("Режим Ra/Rq отключён")
            self.cut_view.selection_start = None
            self.cut_view.selection_end = None
            self.cut_view.has_selection = False
            self.cut_view.stats_text = ""
            self.cut_view.update()

    def retranslate_ui(self):
        s = LANGUAGES.get(self.current_language, LANGUAGES["ru"])
        self.setWindowTitle(s["window_title"])
        self.tab_widget.setTabText(0, s["tab_file"])
        self.tab_widget.setTabText(1, s["tab_view"])
        self.tab_widget.setTabText(2, s["tab_tools"])
        self.tab_widget.setTabText(3, s["tab_settings"])
        self.btn_open.setText(s["btn_open"])
        self.btn_exit.setText(s["btn_exit"])
        self.btn_reset.setText(s["btn_reset"])
        self.btn_screenshot.setText(s["btn_screenshot"])
        self.cut_btn.setText(s["btn_cut"])
        self.reset_cut_btn.setText(s["btn_reset_cut"])
        self.roughness_btn.setText(s["btn_roughness"])
        self.btn_color.setText(s["btn_color"])
        self.btn_settings.setText(s["btn_settings"])
        self.cut_dock.setWindowTitle(s["dock_2d"])
        self.browser_dock.setWindowTitle(s["dock_files"])
        self.label_geo.setText(s["toolbar_geo"])
        self.label_overlay.setText(s["toolbar_overlay"])
        self.label_cmap.setText(s["toolbar_cmap"])
        self.statusBar().showMessage(s["status_ready"].format(self.app_data_folder))
        if self.file_browser:
            self.file_browser.retranslate_ui()
        if self.cut_view:
            self.cut_view.update()

    def open_file_dialog(self):
        s = LANGUAGES.get(self.current_language, LANGUAGES["ru"])
        path, _ = QFileDialog.getOpenFileName(self, s["file_dialog_title"], "", s["file_dialog_filter"])
        if path:
            try:
                dest_path = os.path.join(self.app_data_folder, os.path.basename(path))
                if not os.path.exists(dest_path):
                    shutil.copy2(path, dest_path)
                self.open_file(dest_path)
                self.file_browser.scan_folder()
            except Exception as e:
                QMessageBox.warning(self, s["msg_warning"], s["error_copy"].format(str(e)))

    def open_file(self, path):
        s = LANGUAGES.get(self.current_language, LANGUAGES["ru"])
        try:
            self.afm_data = AFMData()
            if not self.afm_data.load_spm(path):
                QMessageBox.warning(self, s["msg_warning"], s["error_load"])
                return
            first_channel = self.afm_data.channel_names[0]
            data = self.afm_data.get_data(first_channel)
            if data is not None:
                self.color_settings.set_display_range(data.min(), data.max())
            self.gl_widget.load_data(self.afm_data)
            self.gl_widget.color_settings = self.color_settings
            display_channel = self.gl_widget.overlay_channel if self.gl_widget.overlay_channel else self.gl_widget.geometry_channel
            self.cut_view.load_data(self.afm_data, display_channel)
            self.cut_view.color_settings = self.color_settings
            self.geo_combo.clear()
            self.overlay_combo.clear()
            self.overlay_combo.addItem("(Рельеф)")
            for ch in self.afm_data.channel_names:
                self.geo_combo.addItem(ch)
                self.overlay_combo.addItem(ch)
            self.geo_combo.setCurrentText(self.gl_widget.geometry_channel)
            if self.gl_widget.overlay_channel:
                self.overlay_combo.setCurrentText(self.gl_widget.overlay_channel)
            else:
                self.overlay_combo.setCurrentText("(Рельеф)")
            self.cmap_combo.setCurrentIndex(self.color_settings.cmap_index)
            self.cut_btn.setChecked(False)
            self.roughness_btn.setChecked(False)
            self.gl_widget.cut_line_2d = None
            self.cut_dock.setWindowTitle(s["dock_2d"])
            self.statusBar().showMessage(s["status_loaded"].format(os.path.basename(path)))
        except Exception as e:
            QMessageBox.critical(self, s["msg_critical"], s["error_load_detail"].format(str(e)))

    def on_geometry_changed(self, channel_name):
        if self.afm_data and channel_name in self.afm_data.channels:
            self.gl_widget.set_geometry_channel(channel_name)
            if self.gl_widget.overlay_channel is None:
                self.cut_view.set_display_channel(channel_name)
            self.statusBar().showMessage(f"Рельеф: {channel_name}")

    def on_overlay_changed(self, text):
        if self.afm_data is None:
            return
        if text == "(Рельеф)":
            channel = None
            display_channel = self.gl_widget.geometry_channel
        else:
            channel = text
            display_channel = text
        self.gl_widget.set_overlay_channel(channel)
        self.cut_view.set_display_channel(display_channel)
        self.statusBar().showMessage(f"Наложение: {text}")

    def on_cmap_changed(self, idx):
        self.color_settings.cmap_index = idx
        self.gl_widget.set_color_settings(self.color_settings)
        self.cut_view.set_color_settings(self.color_settings)

    def open_color_settings(self):
        s = LANGUAGES.get(self.current_language, LANGUAGES["ru"])
        if self.afm_data is None:
            QMessageBox.warning(self, s["msg_warning"], s["error_no_file"])
            return
        self.color_settings_dialog = ColorSettingsDialog(self.afm_data, self.color_settings, self.gl_widget, self.cut_view, self)
        self.color_settings_dialog.show()

    def open_settings(self):
        self.settings_dialog = SettingsDialog(self)
        self.settings_dialog.show()

    def change_language(self, lang_code):
        self.current_language = lang_code
        self.retranslate_ui()
        if self.color_settings_dialog is not None and not sip.isdeleted(self.color_settings_dialog):
            self.color_settings_dialog.retranslate_ui()
        if self.settings_dialog is not None and not sip.isdeleted(self.settings_dialog):
            self.settings_dialog.retranslate_ui()

    def change_theme(self, dark):
        self.is_dark_theme = dark
        self.apply_theme()

    def apply_theme(self):
        if self.is_dark_theme:
            dark_style = """
            QWidget, QMainWindow, QDialog, QGroupBox, QListWidget, QScrollBar, QComboBox, QPushButton, QLabel, QStatusBar, QDockWidget, QTabWidget, QTabBar {
                background-color: #2b2b2b;
                color: #e0e0e0;
            }
            QToolBar { background-color: #3c3c3c; border: none; spacing: 5px; }
            QToolBar QToolButton { color: #e0e0e0; padding: 8px 12px; border-radius: 4px; }
            QToolBar QToolButton:hover { background-color: #555555; }
            QToolBar QToolButton:checked { background-color: #e94560; }
            QComboBox { background-color: #3c3c3c; color: #e0e0e0; padding: 5px; border: 1px solid #555555; border-radius: 4px; }
            QComboBox:hover { border-color: #888888; }
            QComboBox::drop-down { border: none; }
            QComboBox QAbstractItemView { background-color: #3c3c3c; color: #e0e0e0; }
            QDockWidget { background-color: #3c3c3c; border: 1px solid #555555; }
            QDockWidget::title { background-color: #3c3c3c; color: #e0e0e0; padding: 8px; font-size: 10pt; }
            QStatusBar { background-color: #3c3c3c; color: #aaaaaa; }
            QPushButton { background-color: #3c3c3c; color: #e0e0e0; border-radius: 4px; padding: 6px; border: 1px solid #555555; }
            QPushButton:hover { background-color: #555555; }
            QGroupBox { color: #e0e0e0; border: 1px solid #555555; margin-top: 10px; }
            QGroupBox::title { color: #e0e0e0; }
            QTabWidget::pane { background: #2b2b2b; border: 1px solid #555555; }
            QTabBar::tab { background: #3c3c3c; color: #e0e0e0; padding: 8px 16px; border-right: 1px solid #555555; min-width: 60px; height: 30px; }
            QTabBar::tab:selected { background: #555555; color: #ffffff; }
            QTabBar::tab:hover { background: #4a4a4a; }
            QSlider::groove:horizontal { height: 4px; background: #555555; border-radius: 2px; }
            QSlider::handle:horizontal { background: #e0e0e0; width: 12px; height: 12px; margin: -4px 0; border-radius: 6px; }
            QListWidget { background-color: #3c3c3c; color: #e0e0e0; border: 1px solid #555555; }
            QListWidget::item { padding: 5px; }
            QListWidget::item:selected { background-color: #555555; }
            QScrollBar:vertical { background: #3c3c3c; width: 12px; }
            QScrollBar::handle:vertical { background: #666666; border-radius: 6px; min-height: 20px; }
            QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical { height: 0px; }
            QScrollBar:horizontal { background: #3c3c3c; height: 12px; }
            QScrollBar::handle:horizontal { background: #666666; border-radius: 6px; min-width: 20px; }
            QScrollBar::add-line:horizontal, QScrollBar::sub-line:horizontal { width: 0px; }
            QDialog QPushButton { background-color: #3c3c3c; color: #e0e0e0; border: 1px solid #555555; }
            QDialog QPushButton:hover { background-color: #555555; }
            """
            QApplication.instance().setStyleSheet(dark_style)
        else:
            light_style = """
            QTabBar::tab { background: #e8e8e8; color: #000000; border-right: 1px solid #c0c0c0; min-width: 60px; height: 30px; }
            QTabBar::tab:selected { background: #ffffff; }
            QTabWidget::pane { background: #f0f0f0; }
            QDockWidget::title { background: #d0d0d0; color: #000000; }
            QStatusBar { background: #e0e0e0; color: #000000; }
            """
            QApplication.instance().setStyleSheet(light_style)

    def toggle_cut_mode(self):
        s = LANGUAGES.get(self.current_language, LANGUAGES["ru"])
        if self.afm_data is None:
            QMessageBox.warning(self, s["msg_warning"], s["error_no_file"])
            self.cut_btn.setChecked(False)
            return
        enabled = self.cut_btn.isChecked()
        if enabled and self.roughness_btn.isChecked():
            self.roughness_btn.setChecked(False)
            self.cut_view.set_roughness_mode(False)
        if enabled:
            self.cut_dock.setWindowTitle("Разрез")
        else:
            self.cut_dock.setWindowTitle(s["dock_2d"])
        self.cut_view.set_cut_mode(enabled)
        if enabled:
            self.statusBar().showMessage(s["status_cut_mode"])
        else:
            self.statusBar().showMessage(s["status_cut_off"])

    def perform_cut(self, x1, y1, x2, y2):
        s = LANGUAGES.get(self.current_language, LANGUAGES["ru"])
        try:
            self.gl_widget.split_data(x1, y1, x2, y2)
            self.cut_btn.setChecked(False)
            self.cut_view.cut_mode = False
            self.cut_dock.setWindowTitle(s["dock_2d"])
            self.statusBar().showMessage(s["status_cut_done"])
        except Exception as e:
            QMessageBox.critical(self, s["msg_critical"], s["error_cut"].format(str(e)))

    def toggle_part(self, side):
        self.gl_widget.toggle_part(side)
        self.cut_view.update()

    def reset_cut(self):
        s = LANGUAGES.get(self.current_language, LANGUAGES["ru"])
        self.gl_widget.reset_cut()
        self.cut_view.reset_cut()
        self.cut_btn.setChecked(False)
        self.cut_dock.setWindowTitle(s["dock_2d"])
        self.statusBar().showMessage(s["status_cut_reset"])

    def toggle_roughness_mode(self):
        s = LANGUAGES.get(self.current_language, LANGUAGES["ru"])
        if self.afm_data is None:
            QMessageBox.warning(self, s["msg_warning"], s["error_no_file"])
            self.roughness_btn.setChecked(False)
            return
        enabled = self.roughness_btn.isChecked()
        if enabled and self.cut_btn.isChecked():
            self.cut_btn.setChecked(False)
            self.cut_view.set_cut_mode(False)
            self.cut_dock.setWindowTitle(s["dock_2d"])
        self.cut_view.set_roughness_mode(enabled)
        if enabled:
            self.statusBar().showMessage(s["status_roughness_mode"])
        else:
            self.statusBar().showMessage(s["status_roughness_off"])

    def screenshot(self):
        if self.gl_widget.afm_data is not None:
            s = LANGUAGES.get(self.current_language, LANGUAGES["ru"])
            pixmap = self.gl_widget.grab()
            if not pixmap.isNull():
                path, _ = QFileDialog.getSaveFileName(self, s["screenshot_dialog_title"], "screenshot.png", s["screenshot_filter"])
                if path:
                    pixmap.save(path, "PNG")
                    self.statusBar().showMessage(s["status_screenshot"].format(path))
            else:
                self.statusBar().showMessage("Ошибка создания скриншота")

    def reset_view(self):
        self.gl_widget.rot_x = 30
        self.gl_widget.rot_y = 45
        self.gl_widget.zoom = -200
        self.gl_widget.update()
        s = LANGUAGES.get(self.current_language, LANGUAGES["ru"])
        self.statusBar().showMessage(s["status_reset_view"])

if __name__ == '__main__':
    app = QApplication(sys.argv)
    app.setWindowIcon(QIcon("images/oak_leaf.png"))
    window = MainWindow()
    window.show()
    sys.exit(app.exec())