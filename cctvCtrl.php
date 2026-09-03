<?php

namespace App\Http\Controllers;

use App\WarningMdl;
use App\cctvMdl;
use App\cctvCategoryMdl;
use App\cctvAreaMdl;
use App\msgCenterMsgDataTbl;
use App\cctv_layoutMdl;
use App\sensorMdl;
use App\employeeStatusMdl;
use DateTime;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
class cctvCtrl extends Controller
{

  public function downloadImg(Request $req)
  {
    $filename = $req->input('photo');
    $storagePath = storage_path('app/cctv/' . $filename);

    if (!file_exists($storagePath)) {
      return response()->json(['error' => 'File not found', 'path' => $storagePath], 404);
    }

    // Không dùng response()->download() vì hàm này trả về BinaryFileResponse (không có method ->header() gây lỗi ở Cors.php)
    // Thay vào đó, đọc file và trả về Response thường với header đính kèm
    $fileContent = file_get_contents($storagePath);
    $mimeType = mime_content_type($storagePath) ?: 'image/jpeg';
    
    return response($fileContent, 200, [
        'Content-Type' => $mimeType,
        'Content-Disposition' => 'attachment; filename="' . basename($storagePath) . '"'
    ]);
  }
  public function addNewArea(Request $req)
  {
    $area = $req->input('area');
    $m = cctvAreaMdl::create([
      'area' => json_encode($area),
    ]);
    return [
      'ret_code' => 0,
      'msg' => 'Created new area',
      'data' => $m,
    ];
  }
  public function addNewPurpose(Request $req)
  {
    $purpose_code = $req->input('purpose_code');
    $purpose = $req->input('purpose');
    $m = cctvCategoryMdl::create([
      'purpose_code' => $purpose_code,
      'category' => json_encode($purpose),
    ]);
    return [
      'ret_code' => 0,
      'msg' => 'Created new purpose',
      'data' => $m,
    ];
  }
  public function filterDataWhenSelectedChanges(Request $req)
  {
    $location = $req->input('location');
    $area = $req->input('area');
    $category = $req->input('category');

    // Bắt đầu truy vấn từ model cctvMdl với điều kiện status là 'working'
    $cctvs = cctvMdl::where('status', 'working');

    if ($location) {
      $cctvs = $cctvs->whereRaw('JSON_EXTRACT(location, "$.en") = ?', [$location]);
    }
    if ($area) {
      // $cctvs->area: ["1","2"....]
      // tìm xem area 1,2,3.... có trong mảng $cctvs->area không? 
      $cctvs = $cctvs->whereRaw('JSON_CONTAINS(area, ?)', [$area]);
    }
    if ($category) {
      $cctvs = $cctvs->whereRaw('JSON_CONTAINS(category, ?)', [$category]);
    }
    // $camerasSelected = tổng hợp các giá trị cột code
    $camerasSelected = $cctvs->pluck('code')->toArray();



    // $camerasSelected = $cctvs->pluck('code')->toArray();


    return response()->json(['camerasSelected' => $camerasSelected]);
  }
  public function getListToFilter()
  {
    // cctvMdl lấy tất cả giá trị cột location và lọc trùng lặp
    $locations = cctvMdl::select('location', 'code')->distinct()->get();
    $areas = cctvAreaMdl::all();
    $category = cctvCategoryMdl::all();
    return [
      'locations' => $locations,
      'areas' => $areas,
      'category' => $category,
    ];
  }
  public function getListCategory()
  {
    return cctvCategoryMdl::all();
  }
  public function getListArea()
  {
    return cctvAreaMdl::all();
  }
  public function getLocationByCodeCamera(Request $req)
  {
    $code = $req->input('code');
    $camera = cctvMdl::where('code', $code)->first();
    if ($camera) {
      return [
        'location' => $camera->location,
      ];
    } else {
      return [
        'Nofound',
      ];
    }
  }
  public function cameras()
  {
    return [
      'ret_code' => 0,
      'data' => cctvMdl::get(),
    ];
  }
  public function warnSyno(Request $req)
  {
    if ($req->hasFile('photo')) {
      $path = $req->file('photo')->store('cctv');
      $msg = (':rotating_light: ' . $req->ip);
      $t = [
        'msg_type' => 'm',
        'msg_method' => 'notify',
        'target' => 'VG-CCTV',
        'msg_subject' => '[VG-CCTV] New warning',
        'msg_body' => $msg,
        'msg_url' => 'http://gmo021.cansportsvg.com/api/storage/app/' . $path,
      ];
      msgCenterMsgDataTbl::insert($t);
      return [
        'ret_code' => 0,
        'msg' => 'Warned in Syno chat',
        'photo_path' => 'http://gmo021.cansportsvg.com/api/storage/app/' . $path,
      ];
    } else {
      return [
        'ret_code' => -1,
        'msg' => 'No photo uploaded',
      ];
    }
  }
  public function warning(Request $req)
  {
    $code = $req->code;
    $date = $req->date;
    if (!$code) {
      return [
        'ret_code' => -2,
        'msg' => 'CCTV code is required',
      ];
    }
    if (!$date) {
      return [
        'ret_code' => -3,
        'msg' => 'Captured date is required',
      ];
    }
    if ($req->hasFile('photo')) {
      $originalName = $req->file('photo')->getClientOriginalName();
      $path = "cctv/{$req->date}/{$req->code}";
      $req->file('photo')->storeAs($path, $originalName);
      $x = [];
      if ($req->hasFile('rois')) {
        $roiPath = $path . '/rois';
        foreach ($req->file('rois') as $roi) {
          $name = $roi->getClientOriginalName();
          $x[] = $name;
          $roi->storeAs($roiPath, $name);
        }
      }
      return [
        'ret_code' => 0,
        'msg' => "Photo {$originalName} has been stored in the cctv directory.",
        'photo_path' => 'http://gmo021.cansportsvg.com/api/storage/app/' . $path . '/' . $originalName,
        'rois' => $x,
      ];
    }
    return [
      'ret_code' => -1,
      'msg' => 'No file uploaded',
    ];
  }
  // dashboard
  public function removePhoto(Request $req)
  {
    $path = $req->photoData;
    if (file_exists(storage_path('app/cctv/' . $path))) {
      unlink(storage_path('app/cctv/' . $path));
      return [
        'ret_code' => 0,
        'msg' => 'File removed',
      ];
    } else {
      return [
        'ret_code' => -1,
        'msg' => 'File not found',
      ];
    }
  }

  public function getReport(Request $req)
  {
    $date = $req->input('date', date('Ymd'));
    $root = storage_path('app/cctv/');
    $directoryPath = $root . $date;

    if (!is_dir($directoryPath)) {
      return [];
    }

    $folderNames = array_filter(scandir($directoryPath), function ($item) use ($directoryPath) {
      return $item !== '.' && $item !== '..'
        && is_dir($directoryPath . '/' . $item)
        && $item !== 'thumbshot'
        && $item !== 'fullshot';
    });

    $timeslotList = [];

    if ($req->has('timeslot_list')) {
      $timeslotList = $req->timeslot_list;
    } else {
      for ($h = 0; $h < 24; $h++) {
        $timeslotList[] = sprintf("%02d:00", $h);
        $timeslotList[] = sprintf("%02d:30", $h);
      }
    }
    $resultList = [];
    foreach ($folderNames as $folderName) {
      $res = ['code' => $folderName] + array_fill_keys($timeslotList, []);
      $files = new \FilesystemIterator($directoryPath . '/' . $folderName);
      foreach ($files as $file) {
        if ($file->isFile()) {
          $time = $file->getBasename('.jpg');
          // echo json_encode(strpos($time, 'frame'));
          if (strpos($time, 'frame') !== false) {
            $time = str_replace('frame_', '', $time);
          }
          $hh = substr($time, 0, 2);
          $mm = substr($time, 2, 2);
          if ($mm >= 0 && $mm <= 15) {
            $slot = "$hh:00";
          } else if ($mm > 15 && $mm <= 30) {
            $slot = "$hh:15";
          } else if ($mm > 30 && $mm <= 45) {
            $slot = "$hh:30";
          } else if ($mm > 45) {
            $slot = "$hh:45";
          }
          $res[$slot][] = $date . '/' . $folderName . '/' . $file->getBasename();
        }
      }
      $resultList[] = $res;
    }

    $codes = array_column($resultList, 'code');

    // Truy vấn cctvMdl để lấy thông tin tương ứng với các mã code
    $cctvInfos = cctvMdl::whereIn('code', $codes)
      ->select('code', 'location', 'area', 'category')
      ->get()
      ->keyBy('code');

    // Gắn thông tin từ cctvMdl vào $resultList
    foreach ($resultList as &$result) {
      $code = $result['code'];
      if (isset($cctvInfos[$code])) {
        $result['location'] = $cctvInfos[$code]->location;
        $result['area'] = $cctvInfos[$code]->area;
        $result['category'] = $cctvInfos[$code]->category;
      }
    }

    return $resultList;
  }

  // management
  function getCctv()
  {
    // return cctvMdl::orderBy('updated_at', 'desc')->get();
    $cctvs = cctvMdl::orderBy('updated_at', 'desc')->get();

    // Duyệt qua từng CCTV để lấy thông tin category
    foreach ($cctvs as $cctv) {
      $categoryIds = json_decode($cctv->category);
      if (is_array($categoryIds)) {
        // Truy vấn bảng cctvCategoryMdl để lấy thông tin category
        $categories = cctvCategoryMdl::whereIn('id', $categoryIds)->get();
        $cctv->categories = $categories;
      }
      $areaId = JSON_decode($cctv->area);
      if (is_array($areaId)) {
        $areas = cctvAreaMdl::whereIn('id', $areaId)->get();
        $cctv->areas = $areas;
      }
    }

    return $cctvs;
  }
  // function addCctv(Request $req)
  // {
  //   $e = cctvMdl::where($req->only(["ip"]))->first();
  //   if ($e) {
  //     return [
  //       'ret_code' => -1,
  //       'msg' => 'CCTV already exists',
  //       'data' => $e,
  //     ];
  //   }
  //   $m = cctvMdl::create($req->only(['code', 'ip', 'location', 'status', 'category']));
  //   return [
  //     'ret_code' => 0,
  //     'msg' => 'Created new CCTV',
  //     'data' => $m,
  //   ];
  // }


  public function addCctv(Request $req)
  {
    $e = cctvMdl::where('ip', $req->input('ip'))->first();

    if ($e) {
      return [
        'ret_code' => -1,
        'msg' => 'CCTV đã tồn tại',
        'data' => $e,
      ];
    }

    // Decode location from JSON string
    $location = json_decode($req->input('location'), true);

    // Handle area and category inputs
    $area = $req->input('area');
    $category = $req->input('category');

    // Validate and sanitize area and category as arrays
    if (!is_array($area)) {
      $area = explode(',', $area); // Convert string to array if needed
    }

    if (!is_array($category)) {
      $category = explode(',', $category); // Convert string to array if needed
    }

    // Create CCTV record
    $m = cctvMdl::create([
      'code' => $req->input('code'),
      'ip' => $req->input('ip'),
      'threshold' => $req->input('threshold'),
      'location' => json_encode($location), // Save location as JSON string
      'status' => $req->input('status'),
      'area' => json_encode($area), // Save area as JSON string
      'category' => json_encode($category), // Save category as JSON string
    ]);

    return [
      'ret_code' => 0,
      'msg' => 'Tạo mới CCTV thành công',
      'data' => $m,
    ];
  }

  public function editCctv(Request $req)
  {
    $m = cctvMdl::find($req->id);
    if ($m == null) {
      return [
        'ret_code' => -1,
        'msg' => 'CCTV not found',
      ];
    }

    // Chuyển đổi area thành chuỗi JSON nếu cần thiết
    $area = $req->input('area');
    if (!is_array($area)) {
      $area = explode(',', $area);
    }
    // $areaJson = json_encode($area);
    $areaJson = empty($area) ? null : json_encode($area);

    // Chuyển đổi category thành chuỗi JSON
    $category = $req->input('category');
    if (is_string($category)) {
      $category = json_decode($category, true);
    }
    if (!is_array($category)) {
      $category = explode(',', $category);
    }
    // $categoryJson = json_encode($category);
    $categoryJson = empty($category) ? null : json_encode($category);

    try {
      $m->code = $req->input('code');
      $m->threshold = $req->input('threshold');
      $m->ip = $req->input('ip');
      $m->location = $req->input('location');
      $m->area = $areaJson;
      $m->status = $req->input('status');
      $m->category = $categoryJson;
      $m->save();
      return [
        'ret_code' => 0,
        'msg' => 'CCTV updated successfully',
        'data' => $m,
      ];
    } catch (\Exception $e) {
      return [
        'ret_code' => -1,
        'msg' => 'Failed to update CCTV',
        'error' => $e->getMessage(),
      ];
    }
  }
  public function editCctv__(Request $req)
  {
    // Tìm CCTV theo ID
    $m = cctvMdl::find($req->id);
    if ($m == null) {
      return [
        'ret_code' => -1,
        'msg' => 'CCTV not found',
      ];
    }

    try {
      // Cập nhật thông tin CCTV
      $m->code = $req->input('code');
      $m->ip = $req->input('ip');
      $m->location = $req->input('location');
      $m->status = $req->input('status');
      $m->category = $req->input('category');
      $m->save();

      return [
        'ret_code' => 0,
        'msg' => 'CCTV updated successfully',
        'data' => $m,
      ];
    } catch (\Exception $e) {
      // Xử lý lỗi nếu có
      return [
        'ret_code' => -1,
        'msg' => 'Failed to update CCTV',
        'error' => $e->getMessage(),
      ];
    }
  }
  /**
   * GET /api/cctv/layout
   * Lấy layout camera trên map.
   * Gộp layout + thông tin camera (ip, location…) nếu cần.
   */
  public function getCctvLayout(Request $req)
  {
    // Lấy dữ liệu CCTV (giữ nguyên như cũ)
    $query = cctv_layoutMdl::from('cctv_layout_tbl as l')
      ->join('cctv_tbl as c', 'c.code', '=', 'l.camera_code')
      ->selectRaw('
            l.id,
            l.camera_code,
            l.x_percent,
            l.y_percent,
            l.cam_type,
            l.view_distance,
            l.view_angle,
            l.view_radius,
            l.created_at,
            
            c.ip,
            c.location as location_json,
            c.status
        ')
      ->orderBy('l.camera_code');

    $role = $req->input('role');
    if ($role === 'guard_backgate') {
      $allowedCams = WarningMdl::query()->getConnection()->table('role_cctv_tbl')->where('role_name', $role)->pluck('camera_code')->toArray();
      $query->whereIn('l.camera_code', empty($allowedCams) ? ['NONE'] : $allowedCams);
    }

    $rows = $query->get();


    $sensorsQuery = sensorMdl::select(
      'device_id',
      'location',
      'x_percent',
      'y_percent',
      'sensor_type',
      'created_at'
    );



    $sensors = $sensorsQuery->get();

    return [
      'ret_code' => 0,
      'msg' => 'OK',
      'data' => $rows,
      'sensors' => $sensors,
    ];
  }



  /**
   * POST /api/cctv/layout
   * Body:
   * {
   *   "items": [
   *     {
   *       "camera_code": "B1002",
   *       "cam_type": "upper",
   *       "x_percent": 30.123,
   *       "y_percent": 40.456,
   *       "view_distance": 100,
   *       "view_angle": 45,
   *       "view_radius": null
   *     },
   *     ...
   *   ]
   * }
   *
   * Logic: upsert theo camera_code (có thì update, không có thì insert).
   */

  public function saveSensorLayout(Request $req)
  {
    $items = $req->input('items', []);

    if (!is_array($items) || count($items) === 0) {
      return [
        'ret_code' => -1,
        'msg' => 'No layout items to save',
      ];
    }

    try {
      foreach ($items as $item) {
        if (empty($item['device_id']) || empty($item['location'])) {
          continue; // Bỏ qua nếu thiếu device_id hoặc location (cả 2 đều NOT NULL)
        }

        // UPDATE hoặc INSERT tùy theo tồn tại
        sensorMdl::updateOrCreate(
          ['device_id' => $item['device_id']], // điều kiện tìm
          [
            'location' => $item['location'],
            'x_percent' => isset($item['x_percent']) ? (float) $item['x_percent'] : null,
            'y_percent' => isset($item['y_percent']) ? (float) $item['y_percent'] : null,
            'sensor_type' => $item['sensor_type'] ?? null,
          ]
        );
      }

      return [
        'ret_code' => 0,
        'msg' => 'Layout saved successfully',
      ];
    } catch (\Throwable $e) {
      return [
        'ret_code' => -2,
        'msg' => 'Failed to save layout',
        'error' => $e->getMessage(),
      ];
    }
  }

  public function saveCctvLayout(Request $req)
  {
    $items = $req->input('items', []);

    if (!is_array($items) || count($items) === 0) {
      return [
        'ret_code' => -1,
        'msg' => 'No layout items to save',
      ];
    }

    try {
      foreach ($items as $item) {
        if (empty($item['camera_code'])) {
          continue;
        }

        // UPDATE hoặc INSERT tùy theo tồn tại
        cctv_layoutMdl::updateOrCreate(
          ['camera_code' => $item['camera_code']],  // điều kiện tìm
          [
            'x_percent' => isset($item['x_percent']) ? (float) $item['x_percent'] : 0,
            'y_percent' => isset($item['y_percent']) ? (float) $item['y_percent'] : 0,
            'cam_type' => $item['cam_type'] ?? 'upper',
            'view_distance' => isset($item['view_distance']) ? (float) $item['view_distance'] : null,
            'view_angle' => isset($item['view_angle']) ? (float) $item['view_angle'] : null,
            'view_radius' => isset($item['view_radius']) ? (float) $item['view_radius'] : null,
          ]
        );
      }

      return [
        'ret_code' => 0,
        'msg' => 'Layout saved successfully',
      ];
    } catch (\Throwable $e) {

      return [
        'ret_code' => -2,
        'msg' => 'Failed to save layout',
        'error' => $e->getMessage(),
      ];
    }
  }
  public function deleteCctvLayout(Request $req)
  {
    $cameraCode = $req->input('camera_code');

    if (!$cameraCode) {
      return [
        'ret_code' => -1,
        'msg' => 'camera_code is required',
      ];
    }

    // kiểm tra tồn tại
    $row = cctv_layoutMdl::where('camera_code', $cameraCode)->first();
    if (!$row) {
      return [
        'ret_code' => -2,
        'msg' => "Layout not found for camera_code = {$cameraCode}",
      ];
    }

    $row->delete();

    return [
      'ret_code' => 0,
      'msg' => "Deleted layout for {$cameraCode}",
    ];
  }
  public function deleteSensorLayout(Request $req)
  {
    $device_id = $req->input('device_id');

    if (!$device_id) {
      return [
        'ret_code' => -1,
        'msg' => 'camera_code is required',
      ];
    }

    // kiểm tra tồn tại
    $row = sensorMdl::where('device_id', $device_id)->first();
    if (!$row) {
      return [
        'ret_code' => -2,
        'msg' => "Layout not found for camera_code = {$device_id}",
      ];
    }

    $row->delete();

    return [
      'ret_code' => 0,
      'msg' => "Deleted layout for {$device_id}",
    ];
  }
  public function getUnmappedCctvForLayout()
  {
    // lấy list code đã có layout
    $layoutCodes = cctv_layoutMdl::pluck('camera_code')->toArray();

    $q = cctvMdl::query()
      // ->where('status', 'working')
      ->orderBy('code');

    if (!empty($layoutCodes)) {
      $q->whereNotIn('code', $layoutCodes);
    }

    // chỉ cần vài cột cơ bản
    $rows = $q->get(['code', 'location', 'status']);

    // tổng số camera chưa map
    $total = $rows->count();

    return [
      'ret_code' => 0,
      'msg' => 'OK',
      'total_unmapped' => $total,
      'data' => $rows,
    ];
  }


  public function insertWarningFromAVG(Request $req)
  {
    $cameraCode = $req->input('camera_code');
    $eventCode = $req->input('event_code');

    // SỬA: Nhận 'boxes' thay vì x, y riêng lẻ
    // Backend Python sẽ gửi 'boxes' dưới dạng chuỗi JSON
    $boxes = $req->input('boxes');

    if (!$cameraCode || !$eventCode) {
      return [
        'ret_code' => -1,
        'msg' => 'camera_code and event_code are required',
      ];
    }
    // Get current date for folder structure
    $date = date('Ymd');
    $basePath = storage_path('app/cctv/' . $date);
    // Create directories if they don't exist
    $fullshotDir = $basePath . '/fullshot';
    $thumbshotDir = $basePath . '/thumbshot';
    if (!is_dir($fullshotDir)) {
      mkdir($fullshotDir, 0755, true);
    }
    if (!is_dir($thumbshotDir)) {
      mkdir($thumbshotDir, 0755, true);
    }
    $fullshotPath = null;
    $thumbshotPath = null;
    // Handle fullshot file upload
    if ($req->hasFile('fullshot_url')) {
      $fullshotFile = $req->file('fullshot_url');
      $timestamp = date('His');
      $fullshotFilename = "{$cameraCode}_{$timestamp}_full.jpg";
      $fullshotFile->move($fullshotDir, $fullshotFilename);
      $fullshotPath = $date . '/fullshot/' . $fullshotFilename;
    }
    // Handle thumbshot file upload
    if ($req->hasFile('thumbshot_url')) {
      $thumbshotFile = $req->file('thumbshot_url');
      $timestamp = date('His');
      $thumbshotFilename = "{$cameraCode}_{$timestamp}_thumb.jpg";
      $thumbshotFile->move($thumbshotDir, $thumbshotFilename);
      $thumbshotPath = $date . '/thumbshot/' . $thumbshotFilename;
    }
    // Create record with file paths AND boxes
    // Note: Đảm bảo Model WarningMdl đã có 'boxes' trong $fillable
    $m = WarningMdl::create([
      'camera_code' => $cameraCode,
      'event_code' => $eventCode,
      'thumbshot_url' => $thumbshotPath,
      'fullshot_url' => $fullshotPath,
      'boxes' => $boxes, // Lưu danh sách tọa độ (JSON)
    ]);
    return [
      'ret_code' => 0,
      'msg' => 'Inserted warning from AVG',
      'data' => $m,
    ];
  }

  public function getRecentWarnings(Request $req)
  {
    // số phút gần nhất cần lấy, default 10, giới hạn 1–60 cho an toàn
    $minutes = (int) $req->input('minutes', 240);
    // if ($minutes <= 0 || $minutes > 60) {
    //     $minutes = 10;
    // }

    $query = WarningMdl::query()
      ->select([
        'id',
        'camera_code',
        'event_code',
        'thumbshot_url',
        'fullshot_url',
        'boxes',
        'created_at',
      ])
      ->where('created_at', '>=', Carbon::now()->subMinutes($minutes))
      ->whereNull('status')
      ->orderBy('created_at', 'desc');

    // optional: filter theo role
    $role = $req->input('role');
    if ($role === 'guard_backgate') {
      $allowedCams = WarningMdl::query()->getConnection()->table('role_cctv_tbl')->where('role_name', $role)->pluck('camera_code')->toArray();
      $query->whereIn('camera_code', empty($allowedCams) ? ['NONE'] : $allowedCams);
    }

    // optional: filter theo camera_code
    if ($req->filled('camera_code')) {
      $query->where('camera_code', $req->input('camera_code'));
    }

    $rows = $query->get()->map(function ($row) {
      return [
        'id' => $row->id,
        'camera_code' => $row->camera_code,
        'event_code' => $row->event_code,
        'thumbshot_url' => $row->thumbshot_url,
        'fullshot_url' => $row->fullshot_url,
        'boxes' => $row->boxes,
        'created_at' => $row->created_at,
        // tiện cho FE:
        'created_unix' => strtotime($row->created_at),
      ];
    });

    return [
      'ret_code' => 0,
      'msg' => 'OK',
      'data' => $rows,
    ];
  }

  private function extractLocationNames($locData)
  {
    if (empty($locData)) return [];
    $names = [];
    if (is_array($locData)) {
      foreach (['vi', 'en', 'cn'] as $lang) {
        if (!empty($locData[$lang])) $names[] = mb_strtolower(trim($locData[$lang]));
      }
    } else if (is_string($locData)) {
      $names[] = mb_strtolower(trim($locData));
      $decoded = json_decode($locData, true);
      if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
        foreach (['vi', 'en', 'cn'] as $lang) {
          if (!empty($decoded[$lang])) $names[] = mb_strtolower(trim($decoded[$lang]));
        }
      }
    }
    return array_unique(array_filter($names));
  }

  private function cleanupStaleSessions()
  {
    try {
      // Tìm tất cả những ai đang Online nhưng đã quá 30 giây không gửi Heartbeat
      employeeStatusMdl::where('isOnline', 1)
        ->where('last_activity', '<', Carbon::now()->subSeconds(30))
        ->update(['isOnline' => 0]);
    } catch (\Exception $e) {
      // Bỏ qua lỗi nếu có vấn đề về DB để không làm gián đoạn luồng chính
    }
  }

  // public function checkEmployeeStatus(Request $req)
  // {
  //   try {
  //     $this->cleanupStaleSessions(); // Dọn dẹp các phiên cũ trước khi check
  //     $empno = $req->input('empno');
  //     $currentIp = $req->ip();
  //     // 1. Tìm nhân viên (Logic tìm flexible)
  //     $employee = employeeStatusMdl::where('empno', $empno)->first();

  //     // Nếu không tìm thấy, thử thêm/bớt số 0 ở đầu
  //     if (!$employee && substr($empno, 0, 1) === '0') {
  //       $employee = employeeStatusMdl::where('empno', ltrim($empno, '0'))->first();
  //     } else if (!$employee && substr($empno, 0, 1) !== '0') {
  //       $employee = employeeStatusMdl::where('empno', '0' . $empno)->first();
  //     }
  //     if ($employee) {
  //       $fingerprint = $req->input('fingerprint_hash');

  //       // 2. Timeout Check (30 giây Siêu nhanh)
  //       $lastActivity = $employee->last_activity ? Carbon::parse($employee->last_activity) : null;
  //       $isTimedOut = $lastActivity ? $lastActivity->diffInSeconds(now()) > 30 : true;

  //       // 3. Concurrent Login Check TRÊN DẤU VÂN TAY (Fingerprint)
  //       if ($employee->isOnline && !$isTimedOut) {
  //         // Chỉ chặn nếu TRÌNH DUYỆT KHÁC (Fingerprint hash khác nhau và không phải NULL)
  //         if ($employee->fingerprint_hash && $employee->fingerprint_hash !== $fingerprint) {
  //           return response()->json([
  //             'allow' => false,
  //             'reason' => 'concurrent_login',
  //             'detected_ip' => $employee->ip ?? 'Unknown',
  //             'role' => 'user'
  //           ]);
  //         }
  //       }

  //       // 4. Cấp mã Phiên (Session) và Mã gia hạn (Refresh)
  //       $sessionToken = Str::random(40);
  //       $refreshToken = Str::random(60); // Mã gia hạn 7 ngày

  //       $employee->isOnline = 1;
  //       $employee->ip = $currentIp;
  //       $employee->session_token = $sessionToken;
  //       $employee->refresh_token = $refreshToken; // Lưu vào DB
  //       $employee->fingerprint_hash = $fingerprint; // Lưu vân tay máy tính
  //       $employee->last_activity = now();
  //       $employee->save();

  //       // Lấy danh sách khu vực quản lý nếu là area_manager
  //       $locations = [];
  //       if (isset($employee->role) && $employee->role === 'area_manager') {
  //           $connName = $employee->getConnectionName();
  //           $locations = \DB::connection($connName)->table('employee_areas')->where('empno', $employee->empno)->pluck('location')->toArray();
  //       }

  //       return response()->json([
  //         'allow' => true,
  //         'session_token' => $sessionToken,
  //         'refresh_token' => $refreshToken, // Trả về cho React lưu 7 ngày
  //         'role' => $employee->role ?? 'user',
  //         'role' => $employee->role ?? 'user',
  //         'locations' => $locations
  //       ]);
  //     }
  //     return response()->json([
  //       'allow' => false,
  //       'role' => 'user'
  //     ]);
  //   } catch (\Exception $e) {
  //     return response()->json([
  //       'allow' => false,
  //       'reason' => 'server_error',
  //       'message' => $e->getMessage()
  //     ], 200);
  //   }
  // }
  public function checkEmployeeStatus(Request $req)
  {
    try {
      $this->cleanupStaleSessions(); // Dọn dẹp các phiên cũ trước khi check
      $empno = $req->input('empno');
      $currentIp = $req->ip();
      // 1. Tìm nhân viên (Logic tìm flexible)
      $employee = employeeStatusMdl::where('empno', $empno)->first();

      // Nếu không tìm thấy, thử thêm/bớt số 0 ở đầu
      if (!$employee && substr($empno, 0, 1) === '0') {
        $employee = employeeStatusMdl::where('empno', ltrim($empno, '0'))->first();
      } else if (!$employee && substr($empno, 0, 1) !== '0') {
        $employee = employeeStatusMdl::where('empno', '0' . $empno)->first();
      }
      if ($employee) {
        // 2. Timeout Check (30 giây Siêu nhanh)
        $lastActivity = $employee->last_activity ? Carbon::parse($employee->last_activity) : null;
        $isTimedOut = $lastActivity ? $lastActivity->diffInSeconds(now()) > 30 : true;

        // 3. Concurrent Login Check TRÊN IP
        if ($employee->isOnline && !$isTimedOut) {
          // Chỉ chặn nếu KHÁC IP (nghĩa là đang login ở 1 máy khác)
          if ($employee->ip && $employee->ip !== $currentIp) {
            return response()->json([
              'allow' => false,
              'reason' => 'concurrent_login',
              'detected_ip' => $employee->ip ?? 'Unknown',
              'role' => 'user'
            ]);
          }
        }

        // 4. Cấp mã Phiên (Session) và Mã gia hạn (Refresh)
        // Nếu cùng IP và đang online thì tái sử dụng token để không kích tài khoản cũ ra
        if ($employee->isOnline && !$isTimedOut && $employee->ip === $currentIp) {
            $sessionToken = $employee->session_token ?: Str::random(40);
            $refreshToken = $employee->refresh_token ?: Str::random(60);
        } else {
            $sessionToken = Str::random(40);
            $refreshToken = Str::random(60); // Mã gia hạn 7 ngày
        }

        $employee->isOnline = 1;
        $employee->ip = $currentIp;
        $employee->session_token = $sessionToken;
        $employee->refresh_token = $refreshToken; // Lưu vào DB
        $employee->last_activity = now();
        $employee->save();

        // Lấy danh sách khu vực quản lý nếu là area_manager
        $locations = [];
        if (isset($employee->role) && $employee->role === 'area_manager') {
            $connName = $employee->getConnectionName();
            $empRaw = (string)$empno;
            $empNoZero = ltrim($empRaw, '0');
            $empVariants = array_unique([
                $empRaw,
                (string)$employee->empno,
                $empNoZero,
                ltrim((string)$employee->empno, '0'),
                '0' . $empNoZero,
                '00' . $empNoZero
            ]);
            $locations = \DB::connection($connName)->table('employee_areas')->whereIn('empno', $empVariants)->pluck('location')->toArray();
        }

        return response()->json([
          'allow' => true,
          'session_token' => $sessionToken,
          'refresh_token' => $refreshToken, // Trả về cho React lưu 7 ngày
          'role' => $employee->role ?? 'user',
          'role' => $employee->role ?? 'user',
          'locations' => $locations
        ]);
      }
      return response()->json([
        'allow' => false,
        'role' => 'user'
      ]);
    } catch (\Exception $e) {
      return response()->json([
        'allow' => false,
        'reason' => 'server_error',
        'message' => $e->getMessage()
      ], 200);
    }
  }
  public function heartbeat(Request $req)
  {
    $this->cleanupStaleSessions(); // Dọn dẹp định kỳ mỗi khi có heartbeat gửi lên
    $empno = $req->input('empno');

    // Tìm nhân viên (Flexible)
    $employee = employeeStatusMdl::where('empno', $empno)->first();
    if (!$employee && substr($empno, 0, 1) === '0') {
      $employee = employeeStatusMdl::where('empno', ltrim($empno, '0'))->first();
    } else if (!$employee && substr($empno, 0, 1) !== '0') {
      $employee = employeeStatusMdl::where('empno', '0' . $empno)->first();
    }

    if ($employee) {
      $token = $req->input('session_token');

      // KIỂM TRA: Nếu mã phiên (session_token) khớp 100%
      // Chúng ta sẽ cho phép và cập nhật luôn vân tay mới (để hỗ trợ đa tab trên Brave/Chromium)
      if ($employee->isOnline == 1 && $employee->session_token === $token) {

        $employee->last_activity = now();
        $employee->save();
        return response()->json(['status' => 'ok']);
      }

      return response()->json([
        'status' => 'ignored',
        'reason' => 'session_mismatch',
        'debug' => [
          'is_online' => $employee ? $employee->isOnline : 'no_emp',
          'token_match' => $employee ? ($employee->session_token === $token) : false,
        ],
        'message' => 'Phiên làm việc không hợp lệ hoặc đã đăng nhập từ thiết bị khác.'
      ]);
    }
    return response()->json(['status' => 'error'], 404);
  }
  public function refreshToken(Request $req)
  {
    $empno = $req->input('empno');
    $refreshToken = $req->input('refresh_token');

    // Tìm nhân viên (Chỉ dựa trên empno và refresh_token để vượt qua bộ lọc của Brave/Chromium)
    $employee = employeeStatusMdl::where('empno', $empno)
      ->where('refresh_token', $refreshToken)
      ->first();

    if (!$employee && substr($empno, 0, 1) === '0') {
      $employee = employeeStatusMdl::where('empno', ltrim($empno, '0'))
        ->where('refresh_token', $refreshToken)
        ->first();
    } else if (!$employee && substr($empno, 0, 1) !== '0') {
      $employee = employeeStatusMdl::where('empno', '0' . $empno)
        ->where('refresh_token', $refreshToken)
        ->first();
    }

    // Kiểm tra xem refresh_token có còn hạn (7 ngày) không
    if ($employee) {
      $updatedAt = Carbon::parse($employee->updated_at);
      if ($updatedAt->diffInDays(now()) > 7) {
        return response()->json(['allow' => false, 'reason' => 'refresh_token_expired'], 401);
      }

      // KIỂM TRA ĐA TAB: Nới lỏng thời gian kiểm tra lên 5 phút
      // Nếu họ đang Online hoặc mới Offline gần đây, ta ưu tiên trả về mã phiên CŨ.
      $lastActivity = $employee->last_activity ? Carbon::parse($employee->last_activity) : null;
      $isRecentlyActive = $lastActivity ? $lastActivity->diffInMinutes(now()) < 5 : false;

      if (($employee->isOnline == 1 || $isRecentlyActive) && $employee->session_token) {
        $employee->isOnline = 1;
        $employee->last_activity = now();
        $employee->save();

        return response()->json([
          'allow' => true,
          'session_token' => $employee->session_token,
          'role' => $employee->role ?? 'user'
        ]);
      }

      // Nếu đã Offline quá lâu -> Cấp Session Token hoàn toàn mới
      $newSessionToken = Str::random(40);
      $employee->session_token = $newSessionToken;
      $employee->isOnline = 1;
      $employee->last_activity = now();
      $employee->save();

      return response()->json([
        'allow' => true,
        'session_token' => $newSessionToken,
        'role' => $employee->role ?? 'user'
      ]);
    }

    return response()->json(['allow' => false, 'reason' => 'invalid_refresh_token'], 401);
  }
  public function logout(Request $req)
  {
    $empno = $req->input('empno');

    // Tìm nhân viên (Flexible)
    $employee = employeeStatusMdl::where('empno', $empno)->first();
    if (!$employee && substr($empno, 0, 1) === '0') {
      $employee = employeeStatusMdl::where('empno', ltrim($empno, '0'))->first();
    } else if (!$employee && substr($empno, 0, 1) !== '0') {
      $employee = employeeStatusMdl::where('empno', '0' . $empno)->first();
    }

    if ($employee) {
      $employee->isOnline = 0;
      // Không nên set ip = null để khi máy khác vào còn biết IP nào đang chiếm
      $employee->save();
      return response()->json(['status' => 'logged_out']);
    }
    return response()->json(['status' => 'error'], 404);
  }
  public function getManageWarnings(Request $req)
  {
    // ===== PAGINATION PARAMETERS =====
    $page = max(1, (int) $req->input('page', 1));
    $perPage = min(100, max(1, (int) $req->input('per_page', 20)));
    // ===== BASE QUERY (Camera & Date filters only) =====
    $baseQuery = WarningMdl::query();

    // Filter theo role
    $role = $req->input('role');
    if ($role === 'guard_backgate') {
      $allowedCams = WarningMdl::query()->getConnection()->table('role_cctv_tbl')->where('role_name', $role)->pluck('camera_code')->toArray();
      $baseQuery->whereIn('camera_code', empty($allowedCams) ? ['NONE'] : $allowedCams);
    }

    // 1. Filter by camera_code
    if ($req->filled('camera_code')) {
      $baseQuery->where('camera_code', 'like', '%' . $req->input('camera_code') . '%');
    }
    // 2. Filter by date range
    if ($req->filled('from_date')) {
      try {
        $fromDate = Carbon::parse($req->input('from_date'))->startOfDay();
        $baseQuery->where('created_at', '>=', $fromDate);
      } catch (\Exception $e) {
      }
    }
    if ($req->filled('to_date')) {
      try {
        $toDate = Carbon::parse($req->input('to_date'))->endOfDay();
        $baseQuery->where('created_at', '<=', $toDate);
      } catch (\Exception $e) {
      }
    }
    // ===== CALCULATE COUNTS (Group by event_code) =====
    // We use the base query (without event_code filter) to get counts for all tabs
    $countQuery = clone $baseQuery;
    $rawCounts = $countQuery->select('event_code', \DB::raw('count(*) as total'))
      ->groupBy('event_code')
      ->pluck('total', 'event_code')
      ->toArray();
    // Calculate 'all' count
    $totalAll = array_sum($rawCounts);
    // Standardize counts
    $eventCounts = [
      'all' => $totalAll,
      'smartphone' => $rawCounts['smartphone'] ?? 0,
      'intruder' => $rawCounts['intruder'] ?? 0,
      'fire' => $rawCounts['fire'] ?? 0,
      'crowb' => $rawCounts['crowb'] ?? 0,
      'crowb2' => $rawCounts['crowb2'] ?? 0,
    ];
    // ===== MAIN QUERY (Apply Event Code Filter) =====
    $query = clone $baseQuery;

    $query->select([
      'id',
      'camera_code',
      'event_code',
      'thumbshot_url',
      'fullshot_url',
      'boxes',
      'status',
      'created_at',
      // 'details'removed to avoid SQL error
    ]);
    if ($req->filled('event_code') && $req->input('event_code') !== 'all') {
      $query->where('event_code', $req->input('event_code'));
    }
    // ===== SORTING =====
    $sortBy = $req->input('sort_by', 'created_at');
    $sortOrder = strtolower($req->input('sort_order', 'desc'));
    $allowedSortFields = ['id', 'camera_code', 'event_code', 'created_at'];
    if (!in_array($sortBy, $allowedSortFields))
      $sortBy = 'created_at';
    if (!in_array($sortOrder, ['asc', 'desc']))
      $sortOrder = 'desc';

    $query->orderBy($sortBy, $sortOrder);
    // ===== PAGINATION =====
    $total = $query->count();
    $offset = ($page - 1) * $perPage;

    $rows = $query->offset($offset)
      ->limit($perPage)
      ->get()
      ->map(function ($row) {
        return [
          'id' => $row->id,
          'camera_code' => $row->camera_code,
          'event_code' => $row->event_code,
          'thumbshot_url' => $row->thumbshot_url,
          'fullshot_url' => $row->fullshot_url,
          'boxes' => $row->boxes,
          'status' => $row->status,
          'created_at' => $row->created_at,
          'created_unix' => strtotime($row->created_at),
        ];
      });
    $totalPages = (int) ceil($total / $perPage);
    return [
      'ret_code' => 0,
      'msg' => 'OK',
      'data' => [
        'items' => $rows,
        'counts' => $eventCounts, // Return calculated counts
        'pagination' => [
          'current_page' => $page,
          'per_page' => $perPage,
          'total' => $total,
          'total_pages' => $totalPages,
          'has_next' => $page < $totalPages,
          'has_prev' => $page > 1,
        ],
      ],
    ];
  }

  public function getCctvList(Request $req)
  {
    $page = max(1, (int) $req->input('page', 1));
    $perPage = max(1, (int) $req->input('per_page', 15));
    $sortField = $req->input('sort_field', 'id');
    $sortOrder = strtoupper($req->input('sort_order', 'ASC')) === 'DESC' ? 'DESC' : 'ASC';

    $allowedSortFields = ['id', 'code', 'ip', 'status', 'created_at', 'updated_at'];
    if (!in_array($sortField, $allowedSortFields)) {
      $sortField = 'id';
    }

    $query = cctvMdl::query();

    $search = $req->input('search');
    if ($search) {
      $query->where(function ($q) use ($search) {
        $q->where('code', 'like', "%{$search}%")
          ->orWhere('ip', 'like', "%{$search}%")
          ->orWhere('location', 'like', "%{$search}%");
      });
    }

    $total = $query->count();
    $offset = ($page - 1) * $perPage;

    $items = $query->orderBy($sortField, $sortOrder)
      ->offset($offset)
      ->limit($perPage)
      ->get();

    $totalPages = (int) ceil($total / $perPage);

    $allStats = cctvMdl::query()->selectRaw('count(*) as total, 
        sum(case when cctv_status = "online" or cctv_status is null then 1 else 0 end) as online,
        sum(case when cctv_status = "warning" then 1 else 0 end) as warning,
        sum(case when cctv_status = "offline" then 1 else 0 end) as offline')
      ->first();

    return [
      'ret_code' => 0,
      'msg' => 'OK',
      'data' => $items,
      'stats' => [
        'total' => (int) $allStats->total,
        'online' => (int) $allStats->online,
        'warning' => (int) $allStats->warning,
        'offline' => (int) $allStats->offline,
      ],
      'pagination' => [
        'current_page' => $page,
        'per_page' => $perPage,
        'total' => $total,
        'total_pages' => $totalPages,
      ]
    ];
  }

  public function add_camera(Request $req)
  {
    $m = new cctvMdl();
    return $this->save_camera_logic($m, $req);
  }

  public function update_camera(Request $req)
  {
    $m = cctvMdl::find($req->id);
    if ($m == null) {
      return [
        'ret_code' => -1,
        'msg' => 'CCTV not found',
      ];
    }
    return $this->save_camera_logic($m, $req);
  }

  public function delete_camera(Request $req)
  {
    $m = cctvMdl::find($req->id);
    if ($m) {
      $m->delete();
      return [
        'ret_code' => 0,
        'msg' => 'CCTV deleted successfully',
      ];
    }
    return [
      'ret_code' => -1,
      'msg' => 'CCTV not found',
    ];
  }

  public function proxySnapshot(Request $req)
  {
    $ip = $req->input('ip');
    if (!$ip) {
      return response()->json(['error' => 'IP is required'], 400);
    }
    $url = "http://10.13.34.154:8001/api/cctv/proxy/snapshot?ip=" . $ip;

    $ch = curl_init();
    curl_setopt($ch, CURLOPT_URL, $url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, 1);
    curl_setopt($ch, CURLOPT_BINARYTRANSFER, 1);
    curl_setopt($ch, CURLOPT_TIMEOUT, 10);
    $data = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($httpCode === 200) {
      return response($data)->header('Content-Type', 'image/jpeg');
    }
    return response($data, $httpCode == 0 ? 502 : $httpCode);
  }

  public function saveAiConfig(Request $req)
  {
    $url = "http://10.13.34.154:8001/api/cctv/ai/config";
    $payload = $req->all();

    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
    curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
    curl_setopt($ch, CURLOPT_TIMEOUT, 10);

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    $decoded = json_decode($response, true);
    if ($httpCode === 200) {
      return response()->json($decoded);
    }
    return response()->json($decoded ?: ['error' => 'Failed to save AI config'], $httpCode == 0 ? 502 : $httpCode);
  }

  private function save_camera_logic($m, Request $req)
  {
    try {
      $m->code = $req->input('code');
      $m->username = $req->input('username', 'ps');
      $m->password = $req->input('password', 'ps@12345');
      $m->ip = $req->input('ip');
      $m->threshold = $req->input('threshold', 0.6);
      $m->is_monitored = $req->input('is_monitored', 1);
      $m->alert_muted = $req->input('alert_muted', 0);
      $m->location = $req->input('location');

      if ($req->has('status')) {
        $m->status = $req->input('status');
      }
      if ($req->has('area')) {
        $m->area = is_array($req->input('area')) ? json_encode($req->input('area')) : $req->input('area');
      }
      if ($req->has('category')) {
        $m->category = is_array($req->input('category')) ? json_encode($req->input('category')) : $req->input('category');
      }

      $m->save();

      return [
        'ret_code' => 0,
        'msg' => 'Success',
        'data' => $m,
      ];
    } catch (\Exception $e) {
      return [
        'ret_code' => -1,
        'msg' => 'Failed to save CCTV',
        'error' => $e->getMessage(),
      ];
    }
  }
  public function updateEventStatus(Request $req)
  {
      $id     = $req->input('id');
      $status = $req->input('status'); // 'true' | 'fail' | 'unclear'
      $reason = $req->input('reason'); // optional, chỉ khi status = 'fail'
      $empno  = $req->input('empno') ?? $req->input('verifier'); // Mã số thẻ người xác thực sự kiện

      if (!$id || !$status) {
          return [
              'ret_code' => -1,
              'msg'      => 'ID and Status are required',
          ];
      }

      $event = WarningMdl::find($id);
      if (!$event) {
          return [
              'ret_code' => -1,
              'msg'      => 'Event not found',
          ];
      }

      $oldGuardConfirm = $event->field_guard_confirm;

      $event->status = $status;

      // Lưu lý do khi đánh dấu sai
      if ($status === 'fail' && !empty($reason)) {
          $event->reason = $reason;
      } else {
          // Reset reason nếu đổi sang trạng thái khác
          $event->reason = null;
      }

      // Lưu mã số thẻ người xác thực sự kiện
      if (!empty($empno)) {
          $event->verifier = $empno;
          if ($status === 'true') {
              $event->field_guard_confirm = $empno;
          }
      }

      $event->save();
      $connName = $event->getConnectionName();

      // Ghi log vào incident_history_tbl
      $changes = [
          'status' => ['old' => $event->getOriginal('status'), 'new' => $status],
      ];
      if (empty($oldGuardConfirm) && !empty($event->field_guard_confirm)) {
          $changes['field_guard_confirm'] = ['old' => $oldGuardConfirm, 'new' => $event->field_guard_confirm];
      }

      \DB::connection($connName)->table('incident_history_tbl')->insert([
          'incident_id' => $event->id,
          'action_by'   => $empno ?: 'System',
          'action_type' => 'status_change',
          'details'     => json_encode($changes, JSON_UNESCAPED_UNICODE),
          'created_at'  => \Carbon\Carbon::now()
      ]);

      // EMAIL TRIGGER NẾU VỪA ĐƯỢC BẢO VỆ XÁC NHẬN
      if (empty($oldGuardConfirm) && !empty($event->field_guard_confirm)) {
          $camera = \DB::connection($connName)->table('cctv_tbl')->where('code', $event->camera_code)->first();
          $camLoc = $camera ? $camera->location : '';
          
          $areaManagers = [];
          if ($camLoc) {
              $allAreas = \DB::connection($connName)->table('employee_areas')->get();
              $cctvNames = $this->extractLocationNames($camLoc);
              foreach ($allAreas as $area) {
                  $areaNames = $this->extractLocationNames($area->location);
                  $isMatch = false;
                  foreach ($cctvNames as $cn) {
                      foreach ($areaNames as $an) {
                          if ($cn === $an || mb_strpos($cn, $an) !== false || mb_strpos($an, $cn) !== false) {
                              $isMatch = true;
                              break 2;
                          }
                      }
                  }
                  if ($isMatch) {
                      $areaManagers[] = $area->empno;
                  }
              }
          }
          $areaManagers = array_unique($areaManagers);

          if (!empty($areaManagers)) {
              $displayLoc = $camLoc;
              $camLocDecoded = json_decode($camLoc, true);
              if (json_last_error() === JSON_ERROR_NONE && isset($camLocDecoded['vi'])) {
                  $displayLoc = $camLocDecoded['vi'];
              }

              $msgBody = "<b>Sự kiện CCTV mới cần xử lý</b><br><br>"
                       . "<b>- Mã đơn:</b> #" . $event->id . "<br>"
                       . "<b>- Camera:</b> " . $event->camera_code . " (" . $displayLoc . ")<br>"
                       . "<b>- Thời gian vi phạm:</b> " . \Carbon\Carbon::now()->format('Y-m-d H:i:s') . "<br>"
                       . "<b>- Loại vi phạm:</b> Bất thường an ninh<br><br>"
                       . "Vui lòng đăng nhập hệ thống để xem chi tiết và xử lý.<br>"
                       . "<b>Đường dẫn (Link):</b> <a href='https://gmo021.cansportsvg.com/ps/aac/'>https://gmo021.cansportsvg.com/ps/aac/</a>";

              foreach ($areaManagers as $mgrEmpno) {
                  $mgrRaw = (string)$mgrEmpno;
                  $mgrNoZero = ltrim($mgrRaw, '0');
                  $mgrVariants = array_unique([
                      $mgrRaw,
                      $mgrNoZero,
                      '0' . $mgrNoZero,
                      '00' . $mgrNoZero,
                      '000' . $mgrNoZero
                  ]);

                  $managerUser = \App\globalUserMdl::where(function($q) use ($mgrVariants) {
                      $q->whereIn('empno', $mgrVariants)
                        ->orWhereIn('group_empno', $mgrVariants);
                  })->first();

                  if ($managerUser && !empty($managerUser->email)) {
                      $insertData = [
                          'target' => $managerUser->email,
                          'msg_type' => 's',
                          'msg_subject' => '[CCTV] Có sự kiện mới cần xử lý',
                          'msg_body' => $msgBody,
                          'msg_method' => 'email',
                          'msg_url' => null,
                          'mail_template' => null,
                          'mail_data' => null
                      ];
                      \App\msgCenterMsgDataTbl::insert($insertData);
                  } else {
                      // Log missing email
                      \DB::connection($connName)->table('incident_history_tbl')->insert([
                          'incident_id' => $event->id,
                          'action_by'   => 'System',
                          'action_type' => 'email_failed',
                          'details'     => json_encode(['to' => $mgrEmpno, 'reason' => 'User has no email configured in globalUserMdl'], JSON_UNESCAPED_UNICODE),
                          'created_at'  => \Carbon\Carbon::now()
                      ]);
                  }
              }

              \DB::connection($connName)->table('incident_history_tbl')->insert([
                  'incident_id' => $event->id,
                  'action_by'   => 'System',
                  'action_type' => 'email_sent',
                  'details'     => json_encode(['to' => $areaManagers, 'message' => 'Email notification added to queue'], JSON_UNESCAPED_UNICODE),
                  'created_at'  => \Carbon\Carbon::now()
              ]);
          } else {
              \DB::connection($connName)->table('incident_history_tbl')->insert([
                  'incident_id' => $event->id,
                  'action_by'   => 'System',
                  'action_type' => 'email_failed',
                  'details'     => json_encode(['message' => 'No Area Managers found for location: ' . $camLoc], JSON_UNESCAPED_UNICODE),
                  'created_at'  => \Carbon\Carbon::now()
              ]);
          }
      }

      return [
          'ret_code' => 0,
          'msg'      => 'Status updated successfully',
          'data'     => $event,
      ];
  }

  public function acknowledgeAlert(Request $req)
  {
      $cameraCode = $req->input('camera_code');

      if (!$cameraCode) {
          return response()->json([
              'ret_code' => -1,
              'msg' => 'camera_code is required'
          ], 400);
      }

      try {
          // Tìm camera theo cột code và cập nhật alert_muted thành 1
          $updated = cctvMdl::where('code', $cameraCode)
              ->update(['alert_muted' => 1]);

          if ($updated) {
              return [
                  'ret_code' => 0,
                  'msg' => "Alert muted for {$cameraCode}",
              ];
          } else {
              return [
                  'ret_code' => -2,
                  'msg' => "Camera not found or already muted",
              ];
          }
      } catch (\Exception $e) {
          return response()->json([
              'ret_code' => -3,
              'msg' => 'Failed to acknowledge alert',
              'error' => $e->getMessage(),
          ], 500);
      }
  }
  public function uploadIncidentAttachment(Request $req)
  {
      if (!$req->hasFile('file')) {
          return response()->json(['ret_code' => -1, 'msg' => 'No file uploaded']);
      }

      $file = $req->file('file');
      $fileName = time() . '_' . $file->getClientOriginalName();
      $destinationPath = public_path('/uploads/incidents');
      
      if (!file_exists($destinationPath)) {
          mkdir($destinationPath, 0777, true);
      }
      
      $file->move($destinationPath, $fileName);
      $fileUrl = '/uploads/incidents/' . $fileName;

      return response()->json([
          'ret_code' => 0,
          'msg'      => 'File uploaded successfully',
          'url'      => $fileUrl
      ]);
  }

  public function getIncidentExplanations(Request $req)
  {
      $page = max(1, (int) $req->input('page', 1));
      $perPage = max(1, (int) $req->input('per_page', 16));

      $query = \App\WarningMdl::where('warning_tbl.status', 'true')
          ->leftJoin('cctv_tbl', 'warning_tbl.camera_code', '=', 'cctv_tbl.code')
          ->select('warning_tbl.*', 'cctv_tbl.location as cctv_location');
      
      if ($req->filled('empno')) {
          $empno = $req->input('empno');
          $employee = \App\employeeStatusMdl::where('empno', $empno)->first();
          
          if (!$employee && substr($empno, 0, 1) === '0') {
             $employee = \App\employeeStatusMdl::where('empno', ltrim($empno, '0'))->first();
          } else if (!$employee && substr($empno, 0, 1) !== '0') {
             $employee = \App\employeeStatusMdl::where('empno', '0' . $empno)->first();
          }

          if ($employee && isset($employee->role) && $employee->role === 'area_manager') {
              $connName = $employee->getConnectionName();
              $empRaw = (string)$empno;
              $empNoZero = ltrim($empRaw, '0');
              $empVariants = array_unique([
                  $empRaw,
                  (string)$employee->empno,
                  $empNoZero,
                  ltrim((string)$employee->empno, '0'),
                  '0' . $empNoZero,
                  '00' . $empNoZero
              ]);
              $locations = \DB::connection($connName)->table('employee_areas')->whereIn('empno', $empVariants)->pluck('location')->toArray();
              
              if (!empty($locations)) {
                  // Optimization: Pre-fetch matching cameras from cctv_tbl using extractLocationNames
                  $allCctvs = \DB::connection($connName)->table('cctv_tbl')->select('code', 'location')->get();
                  $matchedCams = [];
                  foreach ($allCctvs as $cctv) {
                      $cctvNames = $this->extractLocationNames($cctv->location);
                      foreach ($locations as $loc) {
                          $assignedNames = $this->extractLocationNames($loc);
                          foreach ($cctvNames as $cn) {
                              foreach ($assignedNames as $an) {
                                  if ($cn === $an || mb_strpos($cn, $an) !== false || mb_strpos($an, $cn) !== false) {
                                      $matchedCams[] = $cctv->code;
                                      break 3;
                                  }
                              }
                          }
                      }
                  }
                  
                  if (empty($matchedCams)) {
                      $query->where('warning_tbl.camera_code', 'NO_MATCH_IMPOSSIBLE_VALUE');
                  } else {
                      $query->whereIn('warning_tbl.camera_code', array_unique($matchedCams));
                  }
              } else {
                  // If area_manager but no locations assigned, return nothing
                  $query->where('warning_tbl.camera_code', 'NO_MATCH_IMPOSSIBLE_VALUE');
              }
          } else if ($employee && isset($employee->role) && $employee->role === 'guard_backgate') {
              $allowedCams = WarningMdl::query()->getConnection()->table('role_cctv_tbl')->where('role_name', $employee->role)->pluck('camera_code')->toArray();
              $query->whereIn('warning_tbl.camera_code', empty($allowedCams) ? ['NONE'] : $allowedCams);
          }
      }

      if ($req->filled('camera_code')) {
          $query->where('warning_tbl.camera_code', 'like', '%' . $req->input('camera_code') . '%');
      }

      if ($req->filled('date')) {
          $query->whereDate('warning_tbl.created_at', $req->input('date'));
      }

      // Clone query to calculate counts and total in ONE fast aggregate query
      $countQuery = clone $query;
      
      $countsResult = $countQuery->select(
          \DB::raw('COUNT(*) as total_count'),
          \DB::raw("SUM(CASE WHEN warning_tbl.event_code = 'smartphone' THEN 1 ELSE 0 END) as smartphone_count"),
          \DB::raw("SUM(CASE WHEN warning_tbl.event_code != 'smartphone' OR warning_tbl.event_code IS NULL THEN 1 ELSE 0 END) as security_count")
      )->first();

      $total = (int) ($countsResult->total_count ?? 0);
      $counts = [
          'security' => (int) ($countsResult->security_count ?? 0),
          'smartphone' => (int) ($countsResult->smartphone_count ?? 0)
      ];

      // Apply type filter to the main query
      if ($req->filled('type')) {
          $type = $req->input('type');
          if ($type === 'smartphone') {
              $query->where('warning_tbl.event_code', 'smartphone');
              $total = $counts['smartphone'];
          } else if ($type === 'security') {
              $query->where(function($q) {
                  $q->where('warning_tbl.event_code', '!=', 'smartphone')
                    ->orWhereNull('warning_tbl.event_code');
              });
              $total = $counts['security'];
          }
      }

      $rows = $query->orderBy('warning_tbl.created_at', 'desc')
                    ->skip(($page - 1) * $perPage)
                    ->take($perPage)
                    ->get();

      // Retrieve names for verifier and field_guard_confirm
      $empnos = [];
      foreach ($rows as $row) {
          if ($row->verifier) $empnos[] = $row->verifier;
          if ($row->field_guard_confirm) $empnos[] = $row->field_guard_confirm;
      }
      $empnos = array_unique($empnos);
      $names = [];
      if (!empty($empnos)) {
          $searchEmpnos = [];
          foreach ($empnos as $e) {
              $searchEmpnos[] = $e;
              if (strlen($e) == 5) $searchEmpnos[] = '0' . $e;
          }
          $users = \App\eDMCHRMMdl::whereIn('EMPNO', $searchEmpnos)
              ->select('EMPNO', 'NAME_S', 'DEPT_NO')
              ->get();
          foreach ($users as $u) {
              $names[$u->EMPNO] = [
                  'name' => $u->NAME_S,
                  'dept' => $u->DEPT_NO
              ];
              if (strlen($u->EMPNO) == 6 && substr($u->EMPNO, 0, 1) === '0') {
                  $names[substr($u->EMPNO, 1)] = $names[$u->EMPNO];
              }
          }
      }

      foreach ($rows as $row) {
          if ($row->verifier) {
              $row->verifier_name = $names[$row->verifier]['name'] ?? $row->verifier;
              $row->verifier_dept = $names[$row->verifier]['dept'] ?? '';
          }
          if ($row->field_guard_confirm) {
              $row->field_guard_confirm_name = $names[$row->field_guard_confirm]['name'] ?? $row->field_guard_confirm;
              $row->field_guard_confirm_dept = $names[$row->field_guard_confirm]['dept'] ?? '';
          }
      }

      $totalPages = (int) ceil($total / $perPage);

      return response()->json([
          'ret_code' => 0,
          'msg'      => 'OK',
          'data'     => [
              'items'      => $rows,
              'counts'     => $counts,
              'pagination' => [
                  'current_page' => $page,
                  'per_page'     => $perPage,
                  'total'        => $total,
                  'total_pages'  => $totalPages,
                  'has_next'     => $page < $totalPages,
                  'has_prev'     => $page > 1,
              ]
          ]
      ]);
  }

  public function updateIncidentExplanation(Request $req)
  {
      $id = $req->input('id');
      if (!$id) {
          return response()->json(['ret_code' => -1, 'msg' => 'ID is required']);
      }

      $event = \App\WarningMdl::find($id);
      if (!$event) {
          return response()->json(['ret_code' => -1, 'msg' => 'Event not found']);
      }

      $actionBy = $req->input('action_by', 'Unknown');

      // Fields from the Excel file
      $fields = [
          'field_guard_confirm',
          'violator_name',
          'violator_empno',
          'violator_dept',
          'corrective_action',
          'attachment_url',
          'dept_confirm',
          'ansp_confirm',
          'incident_status',
          'incident_notes'
      ];

      $changes = [];
      foreach ($fields as $field) {
          if ($req->has($field)) {
              $oldVal = $event->$field;
              $newVal = $req->input($field);
              if ($oldVal != $newVal) {
                  $changes[$field] = ['old' => $oldVal, 'new' => $newVal];
                  $event->$field = $newVal;
              }
          }
      }

      $event->save();
      $connName = $event->getConnectionName();

      if (!empty($changes)) {
          \DB::connection($connName)->table('incident_history_tbl')->insert([
              'incident_id' => $event->id,
              'action_by'   => $actionBy,
              'action_type' => 'update',
              'details'     => json_encode($changes, JSON_UNESCAPED_UNICODE),
              'created_at'  => \Carbon\Carbon::now()
          ]);

          // Email Trigger Check
          if (isset($changes['field_guard_confirm']) && empty($changes['field_guard_confirm']['old']) && !empty($changes['field_guard_confirm']['new'])) {
              
              // 1. Lấy thông tin camera
              $camera = \DB::connection($connName)->table('cctv_tbl')->where('code', $event->camera_code)->first();
              $camLoc = $camera ? $camera->location : '';

              // 2. Tìm Area Manager quản lý khu vực này
              $areaManagers = [];
              if ($camLoc) {
                  $allAreas = \DB::connection($connName)->table('employee_areas')->get();
                  $cctvNames = $this->extractLocationNames($camLoc);
                  foreach ($allAreas as $area) {
                      $areaNames = $this->extractLocationNames($area->location);
                      $isMatch = false;
                      foreach ($cctvNames as $cn) {
                          foreach ($areaNames as $an) {
                              if ($cn === $an || mb_strpos($cn, $an) !== false || mb_strpos($an, $cn) !== false) {
                                  $isMatch = true;
                                  break 2;
                              }
                          }
                      }
                      if ($isMatch) {
                          $areaManagers[] = $area->empno;
                      }
                  }
              }
              $areaManagers = array_unique($areaManagers);

              if (!empty($areaManagers)) {
                  $displayLoc = $camLoc;
                  $camLocDecoded = json_decode($camLoc, true);
                  if (json_last_error() === JSON_ERROR_NONE && isset($camLocDecoded['vi'])) {
                      $displayLoc = $camLocDecoded['vi'];
                  }
                  
                  $msgBody = "<b>Sự kiện CCTV mới cần xử lý</b><br><br>"
                           . "<b>- Mã đơn:</b> #" . $event->id . "<br>"
                           . "<b>- Camera:</b> " . $event->camera_code . " (" . $displayLoc . ")<br>"
                           . "<b>- Thời gian vi phạm:</b> " . \Carbon\Carbon::now()->format('Y-m-d H:i:s') . "<br>"
                           . "<b>- Loại vi phạm:</b> Bất thường an ninh<br><br>"
                           . "Vui lòng đăng nhập hệ thống để xem chi tiết và xử lý.<br>"
                           . "<b>Đường dẫn (Link):</b> <a href='https://gmo021.cansportsvg.com/ps/aac/'>https://gmo021.cansportsvg.com/ps/aac/</a>";

                  foreach ($areaManagers as $empno) {
                      $mgrRaw = (string)$empno;
                      $mgrNoZero = ltrim($mgrRaw, '0');
                      $mgrVariants = array_unique([
                          $mgrRaw,
                          $mgrNoZero,
                          '0' . $mgrNoZero,
                          '00' . $mgrNoZero,
                          '000' . $mgrNoZero
                      ]);

                      $managerUser = \App\globalUserMdl::where(function($q) use ($mgrVariants) {
                          $q->whereIn('empno', $mgrVariants)
                            ->orWhereIn('group_empno', $mgrVariants);
                      })->first();

                      // Nếu có email thì mới gửi
                      if ($managerUser && !empty($managerUser->email)) {
                          $insertData = [
                              'target' => $managerUser->email,
                              'msg_type' => 's',
                              'msg_subject' => '[CCTV] Có sự kiện mới cần xử lý',
                              'msg_body' => $msgBody,
                              'msg_method' => 'email',
                              'msg_url' => null,
                              'mail_template' => null,
                              'mail_data' => null
                          ];
                          \App\msgCenterMsgDataTbl::insert($insertData);
                      } else {
                          // Log missing email
                          \DB::connection($connName)->table('incident_history_tbl')->insert([
                              'incident_id' => $event->id,
                              'action_by'   => 'System',
                              'action_type' => 'email_failed',
                              'details'     => json_encode(['to' => $empno, 'reason' => 'Manager has no email configured'], JSON_UNESCAPED_UNICODE),
                              'created_at'  => \Carbon\Carbon::now()
                          ]);
                      }
                  }

                  \Log::info("Sent CCTV notification to Area Managers: " . implode(',', $areaManagers));

                  \DB::connection($connName)->table('incident_history_tbl')->insert([
                      'incident_id' => $event->id,
                      'action_by'   => 'System',
                      'action_type' => 'email_sent',
                      'details'     => json_encode(['to' => $areaManagers, 'message' => 'Email notification added to queue'], JSON_UNESCAPED_UNICODE),
                      'created_at'  => \Carbon\Carbon::now()
                  ]);
              } else {
                  \DB::connection($connName)->table('incident_history_tbl')->insert([
                      'incident_id' => $event->id,
                      'action_by'   => 'System',
                      'action_type' => 'email_failed',
                      'details'     => json_encode(['message' => 'No Area Managers found for location: ' . $camLoc], JSON_UNESCAPED_UNICODE),
                      'created_at'  => \Carbon\Carbon::now()
                  ]);
              }
          }
      }

      return response()->json([
          'ret_code' => 0,
          'msg'      => 'Incident explanation updated successfully',
          'data'     => $event
      ]);
  }

  public function getIncidentHistory(Request $req)
  {
      $incidentId = $req->input('incident_id');
      if (!$incidentId) {
          return response()->json(['ret_code' => -1, 'msg' => 'incident_id is required']);
      }

      $connName = (new \App\WarningMdl)->getConnectionName();
      $history = \DB::connection($connName)->table('incident_history_tbl')
          ->where('incident_id', $incidentId)
          ->orderBy('created_at', 'desc')
          ->get();

      // Fetch names for action_by
      $empnos = [];
      foreach ($history as $h) {
          if ($h->action_by && $h->action_by !== 'System' && $h->action_by !== 'Unknown') {
              $empnos[] = $h->action_by;
          }
      }
      $empnos = array_unique($empnos);
      $names = [];
      if (!empty($empnos)) {
          $searchEmpnos = [];
          foreach ($empnos as $e) {
              $searchEmpnos[] = $e;
              if (strlen($e) == 5) $searchEmpnos[] = '0' . $e;
          }
          $users = \App\eDMCHRMMdl::whereIn('EMPNO', $searchEmpnos)
              ->select('EMPNO', 'NAME_S', 'DEPT_NO')
              ->get();
          foreach ($users as $u) {
              $names[$u->EMPNO] = [
                  'name' => $u->NAME_S,
                  'dept' => $u->DEPT_NO
              ];
              if (strlen($u->EMPNO) == 6 && substr($u->EMPNO, 0, 1) === '0') {
                  $names[substr($u->EMPNO, 1)] = $names[$u->EMPNO];
              }
          }
      }

      foreach ($history as $h) {
          if ($h->action_by && $h->action_by !== 'System' && $h->action_by !== 'Unknown') {
              $h->action_by_name = $names[$h->action_by]['name'] ?? $h->action_by;
          } else {
              $h->action_by_name = $h->action_by;
          }
      }

      return response()->json([
          'ret_code' => 0,
          'data' => $history
      ]);
  }

  public function getEmployeeInfo(Request $req)
  {
      $empno = $req->input('empno');
      if (!$empno) {
          return response()->json(['ret_code' => 1, 'msg' => 'Vui lòng cung cấp mã thẻ']);
      }

      // Search for matches
      $employees = \App\eDMCHRMMdl::where('EMPNO', 'like', "%{$empno}%")
          ->select('EMPNO', 'NAME_S', 'DEPT_NO')
          ->limit(10)
          ->get();
      
      return response()->json([
          'ret_code' => 0,
          'employees' => $employees
      ]);
  }

  // --- USER MANAGEMENT API ---

  public function getUsers(Request $req)
  {
      $users = \App\employeeStatusMdl::orderBy('created_at', 'desc')->get();
      $connName = (new \App\employeeStatusMdl)->getConnectionName();
      
      // Get all areas and map to empno (handling leading zero variations)
      $allAreas = \DB::connection($connName)->table('employee_areas')->get();
      $areasMap = [];
      foreach ($allAreas as $area) {
          $rawEmp = (string)$area->empno;
          $noZero = ltrim($rawEmp, '0');
          $areasMap[$rawEmp][] = $area->location;
          $areasMap[$noZero][] = $area->location;
          $areasMap['0' . $noZero][] = $area->location;
          $areasMap['00' . $noZero][] = $area->location;
      }

      foreach ($users as $user) {
          $user->locations = isset($areasMap[$user->empno]) ? array_unique($areasMap[$user->empno]) : [];
      }

      // Fetch employee info for names and depts
      $empnos = $users->pluck('empno')->toArray();
      $empnosWithZero = array_map(function($e) { return substr($e, 0, 1) === '0' ? (string)$e : '0' . $e; }, $empnos);
      $empnosNoZero = array_map(function($e) { return ltrim((string)$e, '0'); }, $empnos);
      $allEmpnos = array_unique(array_merge($empnos, $empnosWithZero, $empnosNoZero));

      $employees = \App\eDMCHRMMdl::whereIn('EMPNO', $allEmpnos)
          ->select('EMPNO', 'NAME_S', 'DEPT_NO')
          ->get()
          ->keyBy('EMPNO');

      foreach ($users as $user) {
          $empnoStr = (string)$user->empno;
          $match = isset($employees[$empnoStr]) ? $employees[$empnoStr] : null;
          if (!$match) {
              $withZero = substr($empnoStr, 0, 1) === '0' ? $empnoStr : '0' . $empnoStr;
              $match = isset($employees[$withZero]) ? $employees[$withZero] : null;
          }
          if (!$match) {
              $noZero = ltrim($empnoStr, '0');
              $match = isset($employees[$noZero]) ? $employees[$noZero] : null;
          }
          if ($match) {
              $user->name = $match->NAME_S;
              $user->dept = $match->DEPT_NO;
          }
      }

      // Lấy danh sách location thực tế từ cctv_tbl
      $rawLocations = \App\cctvMdl::select('location')
          ->whereNotNull('location')
          ->where('location', '!=', '')
          ->pluck('location');
          
      $normalizedLocations = [];
      $seenViNames = [];
      
      foreach ($rawLocations as $loc) {
          $decoded = json_decode($loc, true);
          if (json_last_error() === JSON_ERROR_NONE && isset($decoded['vi'])) {
              $viName = trim($decoded['vi']);
              if (!in_array($viName, $seenViNames)) {
                  $seenViNames[] = $viName;
                  $normalizedLocations[] = json_encode([
                      'vi' => $viName,
                      'en' => isset($decoded['en']) ? trim($decoded['en']) : $viName,
                      'cn' => isset($decoded['cn']) ? trim($decoded['cn']) : $viName
                  ], JSON_UNESCAPED_UNICODE);
              }
          } else {
              $trimLoc = trim($loc);
              if (!in_array($trimLoc, $seenViNames) && $trimLoc !== '') {
                  $seenViNames[] = $trimLoc;
                  $normalizedLocations[] = $trimLoc;
              }
          }
      }

      $availableLocations = $normalizedLocations;

      return response()->json([
          'ret_code' => 0,
          'data' => $users,
          'locations' => $availableLocations
      ]);
  }

  public function saveUser(Request $req)
  {
      $empno = $req->input('empno');
      $name = $req->input('name');
      $dept = $req->input('dept');
      $role = $req->input('role', 'user');
      $locations = $req->input('locations', []);

      if (!$empno) {
          return response()->json(['ret_code' => 1, 'msg' => 'Thiếu thông tin mã thẻ']);
      }

      // Tìm user hiện có (thử cả trường hợp có số 0 và không có số 0 ở đầu)
      $user = \App\employeeStatusMdl::where('empno', $empno)->first();
      
      if (!$user && substr($empno, 0, 1) === '0') {
          $empnoNoZero = ltrim($empno, '0');
          $user = \App\employeeStatusMdl::where('empno', $empnoNoZero)->first();
      } else if (!$user && substr($empno, 0, 1) !== '0') {
          $empnoWithZero = '0' . $empno;
          $user = \App\employeeStatusMdl::where('empno', $empnoWithZero)->first();
      }

      if (!$user) {
          $user = new \App\employeeStatusMdl();
          $user->empno = $empno;
      } else {
          // Sử dụng lại empno chuẩn đã có trong DB
          $empno = $user->empno;
      }
      $user->role = $role;
      $user->save();

      // Update locations
      $connName = $user->getConnectionName();
      \DB::connection($connName)->table('employee_areas')->where('empno', $empno)->delete();
      
      if ($role === 'area_manager' && is_array($locations) && count($locations) > 0) {
          $insertData = [];
          foreach ($locations as $loc) {
              $insertData[] = [
                  'empno' => $empno,
                  'location' => $loc
              ];
          }
          \DB::connection($connName)->table('employee_areas')->insert($insertData);
      }

      return response()->json([
          'ret_code' => 0,
          'msg' => 'Lưu người dùng thành công'
      ]);
  }

  public function deleteUser(Request $req)
  {
      $empno = $req->input('empno');
      if (!$empno) {
          return response()->json(['ret_code' => 1, 'msg' => 'Thiếu thông tin mã thẻ']);
      }

      $user = \App\employeeStatusMdl::where('empno', $empno)->first();
      if ($user) {
          $connName = $user->getConnectionName();
          \DB::connection($connName)->table('employee_areas')->where('empno', $empno)->delete();
          $user->delete();
      }

      return response()->json([
          'ret_code' => 0,
          'msg' => 'Đã xóa người dùng'
      ]);
  }

  public function getRoleCameras(Request $req)
  {
      $roleName = $req->input('role_name');
      if (!$roleName) {
          return response()->json(['ret_code' => 1, 'msg' => 'Missing role_name']);
      }

      $cameras = \App\WarningMdl::query()->getConnection()->table('role_cctv_tbl')
          ->where('role_name', $roleName)
          ->pluck('camera_code')
          ->toArray();

      return response()->json([
          'ret_code' => 0,
          'data' => $cameras
      ]);
  }

  public function saveRoleCameras(Request $req)
  {
      $roleName = $req->input('role_name');
      $cameraCodes = $req->input('camera_codes', []);

      if (!$roleName) {
          return response()->json(['ret_code' => 1, 'msg' => 'Missing role_name']);
      }

      $connName = (new \App\WarningMdl)->getConnectionName();
      
      \DB::connection($connName)->table('role_cctv_tbl')->where('role_name', $roleName)->delete();

      if (!empty($cameraCodes) && is_array($cameraCodes)) {
          $insertData = [];
          foreach ($cameraCodes as $code) {
              $insertData[] = [
                  'role_name' => $roleName,
                  'camera_code' => $code,
                  'created_at' => \Carbon\Carbon::now(),
                  'updated_at' => \Carbon\Carbon::now(),
              ];
          }
          \DB::connection($connName)->table('role_cctv_tbl')->insert($insertData);
      }

      return response()->json([
          'ret_code' => 0,
          'msg' => 'Saved role cameras successfully'
      ]);
  }

  public function testSendEmail(Request $req)
  {
      $targetEmail = $req->input('email', 'minhtam.nguyen@spg-sportsgear.com');
      
      $msgBody = "<b>[TEST EMAIL] Kiểm tra hệ thống gửi mail AAC CCTV</b><br><br>"
               . "<b>- Thời gian gửi:</b> " . \Carbon\Carbon::now()->format('Y-m-d H:i:s') . "<br>"
               . "<b>- Trạng thái hệ thống:</b> Hoạt động bình thường<br>"
               . "<b>- Email người nhận:</b> " . $targetEmail . "<br><br>"
               . "Đây là email thử nghiệm từ hệ thống AAC CCTV. Vui lòng không trả lời email này.<br>"
               . "<b>Link hệ thống:</b> <a href='https://gmo021.cansportsvg.com/ps/aac/'>https://gmo021.cansportsvg.com/ps/aac/</a>";

      try {
          $insertData = [
              'target'        => $targetEmail,
              'msg_type'      => 's',
              'msg_subject'   => '[AAC CCTV Test] Thử nghiệm gửi email hệ thống',
              'msg_body'      => $msgBody,
              'msg_method'    => 'email',
              'msg_url'       => null,
              'mail_template'  => null,
              'mail_data'      => null
          ];

          \App\msgCenterMsgDataTbl::insert($insertData);

          return response()->json([
              'ret_code' => 0,
              'msg'      => "Đã đẩy email thử nghiệm tới {$targetEmail} vào bảng msgCenterMsgDataTbl thành công!",
              'data'     => $insertData
          ]);
      } catch (\Exception $e) {
          return response()->json([
              'ret_code' => -1,
              'msg'      => 'Lỗi khi đẩy mail thử nghiệm vào database',
              'error'    => $e->getMessage()
          ], 500);
      }
  }

}
