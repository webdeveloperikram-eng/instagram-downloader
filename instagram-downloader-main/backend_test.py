#!/usr/bin/env python3
"""
Instagram Downloader Backend API Tests
Tests the FastAPI backend endpoints for Instagram video fetching and downloading.
"""

import requests
import sys
import json
from datetime import datetime

class InstagramAPITester:
    def __init__(self, base_url="https://reels-fetch.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_base = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, timeout=30):
        """Run a single API test"""
        url = f"{self.api_base}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=timeout)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=timeout)

            print(f"   Status Code: {response.status_code}")
            
            success = response.status_code == expected_status
            
            try:
                response_data = response.json()
                print(f"   Response: {json.dumps(response_data, indent=2)}")
            except:
                print(f"   Response (non-JSON): {response.text[:200]}...")
                response_data = {}

            if success:
                self.log_test(name, True, f"Status {response.status_code}")
                return True, response_data
            else:
                self.log_test(name, False, f"Expected {expected_status}, got {response.status_code}")
                return False, response_data

        except Exception as e:
            error_msg = str(e)
            print(f"   Error: {error_msg}")
            self.log_test(name, False, error_msg)
            return False, {}

    def test_root_endpoint(self):
        """Test the root API endpoint"""
        return self.run_test("Root Endpoint", "GET", "", 200)

    def test_instagram_fetch_valid_url(self):
        """Test Instagram fetch with a valid public Instagram reel URL"""
        # Using a different public Instagram reel URL
        test_url = "https://www.instagram.com/reel/DCNd_4ay8EP/"
        
        success, response = self.run_test(
            "Instagram Fetch - Valid URL",
            "POST",
            "instagram/fetch",
            200,
            data={"url": test_url}
        )
        
        if success and response:
            if response.get('success'):
                videos = response.get('videos', [])
                if videos:
                    print(f"   ✓ Fetched {len(videos)} video(s)")
                    video = videos[0]
                    print(f"   ✓ Video ID: {video.get('id')}")
                    print(f"   ✓ Title: {video.get('title')}")
                    print(f"   ✓ Uploader: {video.get('uploader')}")
                    return True, video
                else:
                    self.log_test("Instagram Fetch - Valid URL", False, "No videos returned")
                    return False, {}
            else:
                self.log_test("Instagram Fetch - Valid URL", False, f"API returned success=false: {response.get('message')}")
                return False, response
        
        return False, {}

    def test_instagram_fetch_invalid_url(self):
        """Test Instagram fetch with invalid URL"""
        success, response = self.run_test(
            "Instagram Fetch - Invalid URL",
            "POST",
            "instagram/fetch",
            400,
            data={"url": "https://example.com/not-instagram"}
        )
        return success

    def test_instagram_fetch_empty_url(self):
        """Test Instagram fetch with empty URL"""
        success, response = self.run_test(
            "Instagram Fetch - Empty URL",
            "POST",
            "instagram/fetch",
            400,
            data={"url": ""}
        )
        return success

    def test_instagram_download(self, video_url):
        """Test Instagram download endpoint"""
        if not video_url:
            self.log_test("Instagram Download", False, "No video URL provided")
            return False
            
        print(f"\n🔍 Testing Instagram Download...")
        print(f"   Video URL: {video_url}")
        
        try:
            response = requests.post(
                f"{self.api_base}/instagram/download",
                json={"url": video_url},
                timeout=60  # Longer timeout for downloads
            )
            
            print(f"   Status Code: {response.status_code}")
            
            if response.status_code == 200:
                content_type = response.headers.get('content-type', '')
                content_length = response.headers.get('content-length', 0)
                
                print(f"   Content-Type: {content_type}")
                print(f"   Content-Length: {content_length} bytes")
                
                if 'video' in content_type and int(content_length or 0) > 1000:
                    self.log_test("Instagram Download", True, f"Downloaded {content_length} bytes")
                    return True
                else:
                    self.log_test("Instagram Download", False, f"Invalid content: {content_type}, {content_length} bytes")
                    return False
            else:
                try:
                    error_data = response.json()
                    self.log_test("Instagram Download", False, f"Status {response.status_code}: {error_data}")
                except:
                    self.log_test("Instagram Download", False, f"Status {response.status_code}: {response.text[:200]}")
                return False
                
        except Exception as e:
            self.log_test("Instagram Download", False, str(e))
            return False

    def test_stats_endpoint(self):
        """Test the statistics endpoint"""
        return self.run_test("Stats Endpoint", "GET", "instagram/stats", 200)

    def test_set_cookies_endpoint(self):
        """Test set Instagram cookies endpoint"""
        success, response = self.run_test(
            "Set Instagram Cookies",
            "POST", 
            "instagram/set-cookies",
            200,
            data={
                "sessionid": "test_session_id",
                "ds_user_id": "test_user_id", 
                "csrftoken": "test_csrf_token"
            }
        )
        
        if success and response:
            session_id = response.get('session_id')
            if session_id:
                print(f"   ✓ Session ID created: {session_id}")
                return True, session_id
        
        return False, None

    def test_fetch_by_username_valid(self):
        """Test fetch by username with valid username"""
        success, response = self.run_test(
            "Fetch by Username - Valid",
            "POST",
            "instagram/fetch-by-username", 
            200,
            data={"username": "instagram"}
        )
        return success

    def test_fetch_by_username_invalid(self):
        """Test fetch by username with invalid username"""  
        success, response = self.run_test(
            "Fetch by Username - Invalid",
            "POST",
            "instagram/fetch-by-username",
            400,
            data={"username": "invalid@user#name!"}
        )
        return success

    def test_fetch_by_username_empty(self):
        """Test fetch by username with empty username"""
        success, response = self.run_test(
            "Fetch by Username - Empty",
            "POST", 
            "instagram/fetch-by-username",
            400,
            data={"username": ""}
        )
        return success

    def print_summary(self):
        """Print test summary"""
        print(f"\n{'='*60}")
        print(f"📊 TEST SUMMARY")
        print(f"{'='*60}")
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%" if self.tests_run > 0 else "0%")
        
        if self.tests_run - self.tests_passed > 0:
            print(f"\n❌ FAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"   - {result['test']}: {result['details']}")
        
        return self.tests_passed == self.tests_run

def main():
    print("🚀 Starting Instagram Downloader Backend API Tests")
    print("=" * 60)
    
    tester = InstagramAPITester()
    
    # Test sequence
    print("\n1. Testing Root API Endpoint...")
    tester.test_root_endpoint()
    
    print("\n2. Testing Set Instagram Cookies...")
    cookie_success, session_id = tester.test_set_cookies_endpoint()
    
    print("\n3. Testing Instagram Fetch with Valid URL...")
    success, video_data = tester.test_instagram_fetch_valid_url()
    video_url = video_data.get('url') if success and video_data else None
    
    print("\n4. Testing Instagram Fetch with Invalid URL...")
    tester.test_instagram_fetch_invalid_url()
    
    print("\n5. Testing Instagram Fetch with Empty URL...")
    tester.test_instagram_fetch_empty_url()
    
    print("\n6. Testing Fetch by Username - Valid...")
    tester.test_fetch_by_username_valid()
    
    print("\n7. Testing Fetch by Username - Invalid...")
    tester.test_fetch_by_username_invalid()
    
    print("\n8. Testing Fetch by Username - Empty...")
    tester.test_fetch_by_username_empty()
    
    print("\n9. Testing Stats Endpoint...")
    tester.test_stats_endpoint()
    
    print("\n10. Testing Instagram Download...")
    if video_url:
        tester.test_instagram_download(video_url)
    else:
        tester.log_test("Instagram Download", False, "Skipped - no valid video URL from fetch test")
    
    # Print summary
    all_passed = tester.print_summary()
    
    # Save results to file
    with open('/app/test_reports/backend_api_results.json', 'w') as f:
        json.dump({
            'timestamp': datetime.now().isoformat(),
            'total_tests': tester.tests_run,
            'passed_tests': tester.tests_passed,
            'success_rate': f"{(tester.tests_passed/tester.tests_run*100):.1f}%" if tester.tests_run > 0 else "0%",
            'test_results': tester.test_results
        }, f, indent=2)
    
    return 0 if all_passed else 1

if __name__ == "__main__":
    sys.exit(main())